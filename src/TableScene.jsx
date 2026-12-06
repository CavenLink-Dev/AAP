import {TableExperience} from './TableExperience.jsx';
import {useContext, useEffect, useRef} from 'react';
import * as THREE from 'three';
import {createTableChips} from './TableChipMeshes.js';

const TAU = Math.PI * 2;
const ELEVATION = Math.PI/4;
const CAMERA_WIDTH = 11.96;
const BASE_RAIL = [[5.57,3.43,-.84],[5.76,3.6,-.72],[5.85,3.67,-.54],[5.86,3.68,-.35]];
const GOLD_RAIL = [[5.84,3.66,-.52],[5.875,3.695,-.48],[5.875,3.695,-.437],[5.85,3.67,-.405]];
const PADDED_RAIL = [[5.85,3.68,-.41],[5.88,3.71,-.27],[5.86,3.69,-.138],[5.81,3.64,-.007],
  [5.72,3.55,.092],[5.58,3.42,.148],[5.45,3.29,.145],[5.33,3.20,.082],[5.25,3.12,.006]];
const RAIL_PROFILE = [...BASE_RAIL,...GOLD_RAIL,...PADDED_RAIL];

function verticalRailBounds(scale,blackjack) {
  let low = Infinity, high = -Infinity;
  for (const [,depth,height] of RAIL_PROFILE) {
    const y = height*Math.cos(ELEVATION);
    const z = depth*scale*Math.sin(ELEVATION);
    low = Math.min(low,y-z);
    high = Math.max(high,y+z*(blackjack ? .52 : 1));
  }
  return [low,high];
}

function fitRail(height,blackjack) {
  let min = .06, max = 5;
  for (let step=0;step<16;step++) {
    const scale = (min+max)/2;
    const [low,high] = verticalRailBounds(scale,blackjack);
    if (high-low > height) max = scale;
    else min = scale;
  }
  const [low,high] = verticalRailBounds(min,blackjack);
  return {depth:min,center:(low+high)/2};
}

const rounded = (coordinate, power) => Math.sign(coordinate) * Math.abs(coordinate) ** power;
const outlineX = value => rounded(value, .82);
const outlineZ = (value, blackjack) => blackjack ? Math.max(-.52,rounded(value,.87)) : rounded(value,.90);

function surface(profile,blackjack) {
  const positions = [], uvs = [], indices = [];
  const steps = 144;
  for (let ring = 0; ring < profile.length; ring++) {
    const [x, z, y] = profile[ring];
    for (let i = 0; i <= steps; i++) {
      const angle = i / steps * TAU;
      positions.push(x * outlineX(Math.cos(angle)), y, z * outlineZ(Math.sin(angle),blackjack));
      uvs.push(i / steps, ring / (profile.length - 1));
      if (ring && i) {
        const current = ring * (steps + 1) + i;
        const prior = current - steps - 1;
        indices.push(prior - 1, current - 1, current, prior - 1, current, prior);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function fabricGrain() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(512, 512);
  const cross = [-18,4,16,0];
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const pixel = (y*512+x)*4;
      const weave = cross[(x + (y >> 2)*2) % cross.length] + cross[(y + (x >> 2)*2) % cross.length];
      const value = 151 + weave + Math.random()*58;
      image.data[pixel] = image.data[pixel+1] = image.data[pixel+2] = value;
      image.data[pixel+3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

function leatherGrain() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#767676';
  ctx.fillRect(0,0,256,256);
  for (let row=0;row<256;row+=4) {
    for (let col=0;col<256;col+=5) {
      const x = col + (row % 8 ? 2.5 : 0) + Math.random();
      const y = row + Math.random()*1.7;
      const shade = 130 + Math.floor(Math.random()*39);
      ctx.fillStyle = 'rgb('+shade+' '+shade+' '+shade+')';
      ctx.beginPath();
      ctx.ellipse(x,y,1.2+Math.random()*.8,1.25,.55,0,TAU);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16,2);
  return texture;
}

function feltTexture(noise,blackjack) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const field = ctx.createRadialGradient(410, 390, 25, 510, 510, 650);
  field.addColorStop(0, blackjack ? '#343130' : '#781d29');
  field.addColorStop(.59, blackjack ? '#292727' : '#631720');
  field.addColorStop(1, blackjack ? '#1c1b1b' : '#391015');
  ctx.fillStyle = field;
  ctx.fillRect(0,0,1024,1024);
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = .34;
  for (let x = 0; x < 1024; x += 512) {
    for (let y = 0; y < 1024; y += 512) ctx.drawImage(noise.image, x, y);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function shadowMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const shade = ctx.createRadialGradient(128,128,19,128,128,126);
  shade.addColorStop(0,'#070408eb');
  shade.addColorStop(.58,'#090609a3');
  shade.addColorStop(1,'#09060900');
  ctx.fillStyle = shade;
  ctx.fillRect(0,0,256,256);
  return new THREE.CanvasTexture(canvas);
}

export function TableScene({variant = 'poker', stacks, flights}) {
  const {graphics,motion} = useContext(TableExperience);
  const wrapper = useRef(null);
  const updateChips = useRef(null);
  useEffect(() => {
    const holder = wrapper.current;
    if (graphics === 'low') return;
    const blackjack = variant === 'blackjack';
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'});
    } catch {
      return;
    }
    const pixelLimit = graphics === 'high' ? 2 : (navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4) ? 1.2 : 1.75;
    renderer.setPixelRatio(Math.min(pixelLimit, window.devicePixelRatio));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    holder.append(renderer.domElement);
    holder.classList.add('rendering');
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-CAMERA_WIDTH/2,CAMERA_WIDTH/2,1,-1,.1,80);
    camera.position.set(0,16*Math.sin(ELEVATION),16*Math.cos(ELEVATION));
    camera.lookAt(0,0,0);
    const model = new THREE.Group();
    scene.add(model, new THREE.HemisphereLight('#fff0dc', '#211614', 1.36));
    for (const [color, intensity, x, y, z] of [
      ['#ffe1bb', 2.65, -4, 8, 5], ['#dfbe85', 1.7, 3, 3, -5], ['#cbd0cf', 1.15, 6, 5, 4],
    ]) {
      const light = new THREE.DirectionalLight(color, intensity);
      light.position.set(x, y, z);
      scene.add(light);
    }

    const texture = fabricGrain();
    const leatherTexture = leatherGrain();
    const surfaceShadow = shadowMap();
    const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(16,10),
      new THREE.MeshBasicMaterial({map:surfaceShadow,transparent:true,depthWrite:false}));
    floorShadow.rotation.x = -Math.PI/2;
    floorShadow.position.set(.18,-1.91,.40);
    const wood = new THREE.MeshStandardMaterial({color:'#2a201b',roughness:.63,bumpMap:texture,bumpScale:.038});
    const feet = new THREE.BoxGeometry(2.12,.16,1.7);
    const supports = new THREE.BoxGeometry(.56,1.13,.73);
    const footShadowGeometry = new THREE.PlaneGeometry(3.3,2.8);
    const footShadowMaterial = new THREE.MeshBasicMaterial({map:surfaceShadow,transparent:true,opacity:.71,depthWrite:false});
    for (const x of [-2.26,2.26]) {
      const foot = new THREE.Mesh(feet,wood);
      const leg = new THREE.Mesh(supports,wood);
      const contact = new THREE.Mesh(footShadowGeometry,footShadowMaterial);
      foot.position.set(x,-1.83,.5);
      leg.position.set(x,-1.24,.5);
      contact.rotation.x = -Math.PI/2;
      contact.position.set(x,-1.913,.5);
      model.add(contact,foot,leg);
    }
    model.add(floorShadow);
    const feltGeo = new THREE.CircleGeometry(1, 144);
    feltGeo.rotateX(-Math.PI/2);
    const feltVertices = feltGeo.getAttribute('position');
    for (let vertex = 0; vertex < feltVertices.count; vertex++) {
      feltVertices.setX(vertex,outlineX(feltVertices.getX(vertex)));
      feltVertices.setZ(vertex,outlineZ(feltVertices.getZ(vertex),blackjack));
    }
    const felt = new THREE.Mesh(feltGeo, new THREE.MeshStandardMaterial({
      map:feltTexture(texture,blackjack), bumpMap:texture, bumpScale:.012, roughness:1, color:'#ddd2c1',
    }));
    felt.scale.set(5.29, 1, 3.17);
    model.add(felt);
    function add(profile, parameters) {
      const material = new THREE.MeshStandardMaterial({side:THREE.DoubleSide, ...parameters});
      model.add(new THREE.Mesh(surface(profile,blackjack), material));
    }
    add(BASE_RAIL,{color:'#171312', roughness:.45, metalness:.28});
    const goldTrim = getComputedStyle(document.documentElement).getPropertyValue('--casino-gold').trim();
    add(GOLD_RAIL,{color:goldTrim, emissive:goldTrim, emissiveIntensity:.14, roughness:.42, metalness:.33});
    add(PADDED_RAIL,{color:'#27211f', roughness:.66, bumpMap:leatherTexture, bumpScale:.027});
    add([[5.39,3.235,.121],[5.408,3.249,.132]], {color:'#98744e', roughness:.79});
    add([[4.52,2.50,.006],[4.545,2.52,.006]], {color:'#c3a66c', roughness:1});
    add([[4.60,2.56,.007],[4.61,2.57,.007]], {color:'#a88650', roughness:1});

    const chips = createTableChips(model,camera,blackjack,surfaceShadow,motion === 'gentle');
    let chipFrame = 0;
    let lost = false;
    function draw(now = performance.now()) {
      if (lost) return;
      const moving = chips.draw(now);
      renderer.render(scene,camera);
      if (moving && !chipFrame) chipFrame = requestAnimationFrame(time => { chipFrame = 0; draw(time); });
    }
    updateChips.current = (stacks,flights) => {
      chips.update(stacks,flights,performance.now());
      draw();
    };
    function contextLost(event) {
      event.preventDefault();
      lost = true;
      holder.classList.remove('rendering');
    }
    function contextRestored() {
      lost = false;
      holder.classList.add('rendering');
      draw();
    }
    renderer.domElement.addEventListener('webglcontextlost',contextLost);
    renderer.domElement.addEventListener('webglcontextrestored',contextRestored);
    const resize = () => {
      if (!holder.clientWidth || !holder.clientHeight) return;
      const halfHeight = CAMERA_WIDTH*holder.clientHeight/holder.clientWidth/2;
      const {depth,center} = fitRail(2*halfHeight-.36,blackjack);
      model.scale.z = depth;
      camera.top = center+halfHeight;
      camera.bottom = center-halfHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(holder.clientWidth, holder.clientHeight);
      chips.resize();
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(holder);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(chipFrame);
      updateChips.current = null;
      chips.dispose();
      renderer.domElement.removeEventListener('webglcontextlost',contextLost);
      renderer.domElement.removeEventListener('webglcontextrestored',contextRestored);
      const geometries = new Set(), materials = new Set();
      scene.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => { material.map?.dispose(); material.dispose(); });
      texture.dispose();
      leatherTexture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      holder.classList.remove('rendering');
    };
  }, [variant,graphics,motion]);
  useEffect(() => updateChips.current?.(stacks,flights),[stacks,flights]);
  return <div ref={wrapper} className="table-scene" aria-hidden="true"><div className="fallback-felt"/></div>;
}
