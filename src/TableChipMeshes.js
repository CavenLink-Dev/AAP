import * as THREE from 'three';
import {DENOMINATIONS} from './chipRack.js';
import {paintChipEdge, paintChipFace, paintChipRelief} from './chipArt.js';
import {chipRows} from './chipStacks.js';
import {tableTime} from './tableTiming.js';
import {chipClusterCenter, chipSlide} from './chipMotion.js';

const THICKNESS = .031;
const CAPACITY = 192;
const SHADOW_CAPACITY = 96;

function chipGeometry() {
  const segments = 64;
  const rings = 8;
  const geometry = new THREE.CylinderGeometry(1,1,THICKNESS,segments,rings);
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const sideVertices = (segments+1)*(rings+1);
  // Round off the pressed rim, leaving a narrow seam between stacked chips.
  for (let vertex=0;vertex<positions.count;vertex++) {
    const y = positions.getY(vertex);
    const round = Math.max(0,(Math.abs(y)*2/THICKNESS-.63)/.37);
    const taper = 1-.047*round*round;
    positions.setX(vertex,positions.getX(vertex)*taper);
    positions.setZ(vertex,positions.getZ(vertex)*taper);
    if (vertex < sideVertices) {
      const angle = round*.8;
      normals.setXYZ(vertex,normals.getX(vertex)*Math.cos(angle),Math.sign(y)*Math.sin(angle),normals.getZ(vertex)*Math.cos(angle));
      uv.setX(vertex,1-uv.getX(vertex));
    }
  }
  return geometry;
}

function chipTexture(face,paint) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = face ? 384 : 64;
  const ctx = canvas.getContext('2d');
  ctx.scale(3,face ? 3 : 4);
  paint(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

export function createTableChips(model,camera,blackjack,shadowTexture,gentle = false) {
  const chipGroup = new THREE.Group();
  model.add(chipGroup);
  const geometry = chipGeometry();
  const faceRelief = chipTexture(true,ctx => paintChipRelief(ctx,true));
  const edgeRelief = chipTexture(false,ctx => paintChipRelief(ctx,false));
  const meshes = DENOMINATIONS.map((_,index) => {
    const faceInk = chipTexture(true,ctx => paintChipFace(ctx,index));
    const edgeInk = chipTexture(false,ctx => paintChipEdge(ctx,index));
    faceInk.colorSpace = edgeInk.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({map:faceInk,bumpMap:faceRelief,bumpScale:.0025,roughness:.78,color:'#f9f4ea'});
    const edge = new THREE.MeshStandardMaterial({map:edgeInk,bumpMap:edgeRelief,bumpScale:.0019,roughness:.81,color:'#e9ddd2'});
    const mesh = new THREE.InstancedMesh(geometry,[edge,face,face],CAPACITY);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    chipGroup.add(mesh);
    return mesh;
  });
  const shadowGeometry = new THREE.PlaneGeometry(2,2);
  shadowGeometry.rotateX(-Math.PI/2);
  const shadowMaterial = new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity:.61,depthWrite:false});
  const shadows = new THREE.InstancedMesh(shadowGeometry,shadowMaterial,SHADOW_CAPACITY);
  shadows.count = 0;
  shadows.frustumCulled = false;
  shadows.renderOrder = 1;
  chipGroup.add(shadows);
  const ray = new THREE.Raycaster();
  const screen = new THREE.Vector2();
  const hit = new THREE.Vector3();
  const plane = new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const transform = new THREE.Object3D();
  let stacks = [], flights = [];
  let needsLayout = true;
  let moving = false;
  const starts = new Map();
  const reduced = gentle || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function onFelt([x,y]) {
    screen.set(x/50-1,1-y/50);
    ray.setFromCamera(screen,camera);
    if (!ray.ray.intersectPlane(plane,hit)) return [0,0];
    model.worldToLocal(hit);
    return [hit.x,hit.z];
  }

  function group({rows,position,small,pile},from,progress) {
    if (!rows.length) return;
    const radius = pile || small ? .14 : .193;
    const heightScale = radius/.18;
    const scaleX = model.scale.x;
    const scaleZ = model.scale.z;
    const spaceX = radius*2.23/scaleX;
    const spaceZ = radius*2.7/scaleZ;
    const stagger = rows.length > 1 ? .28*spaceX : 0;
    const extentX = (rows[0].length-1)*spaceX/2+stagger;
    const extentZ = (rows.length-1)*spaceZ/2;
    const anchor = point => chipClusterCenter(...onFelt(point),extentX,extentZ,radius*1.16/scaleX,radius*1.16/scaleZ,blackjack);
    const [tx,tz] = anchor(position);
    const [sx,sz] = from ? anchor(from) : [tx,tz];
    rows.forEach((row,rowIndex) => {
      row.forEach(({index,layers},column) => {
        const slot = rowIndex*3+column;
        const physics = chipSlide(from ? progress-slot*.019 : 1);
        const offsetX = (column-(row.length-1)/2)*spaceX+(rowIndex%2 ? stagger : -stagger);
        const px = sx+(tx-sx)*physics.slide+offsetX;
        const pz = sz+(tz-sz)*physics.slide+(extentZ-rowIndex*spaceZ);
        const mesh = meshes[index];
        if (shadows.count < SHADOW_CAPACITY) {
          transform.position.set(px*scaleX+.022,.006,pz*scaleZ+.035);
          transform.scale.set(radius*(1.31+layers*.008),1,radius*(1.28+layers*.006));
          transform.rotation.set(0,0,0);
          transform.updateMatrix();
          shadows.setMatrixAt(shadows.count++,transform.matrix);
        }
        for (let layer=0;layer<layers && mesh.count<CAPACITY;layer++) {
          const phase = slot*.47+layer*1.87;
          const offset = radius*.038;
          const clearance = radius*Math.sin(Math.abs(physics.tilt));
          const height = THICKNESS*heightScale*(layer+.5)+.003+physics.lift+clearance;
          transform.position.set(px*scaleX+Math.sin(phase)*offset,height,pz*scaleZ+Math.cos(phase)*offset);
          transform.rotation.set(physics.tilt,slot*.82+layer*.11+Math.sin(phase)*.13,0);
          transform.scale.set(radius,heightScale,radius);
          transform.updateMatrix();
          mesh.setMatrixAt(mesh.count++,transform.matrix);
        }
      });
    });
  }

  return {
    update(nextStacks,nextFlights,now) {
      stacks = nextStacks.map(stack => ({...stack,rows:chipRows(stack.rack,stack.pile)}));
      flights = nextFlights.map(flight => ({...flight,rows:chipRows(flight.rack,true)}));
      needsLayout = true;
      for (const id of starts.keys()) if (!flights.some(flight => flight.id === id)) starts.delete(id);
      for (const flight of flights) if (!starts.has(flight.id)) starts.set(flight.id,now);
    },
    resize() {
      needsLayout = true;
    },
    draw(now) {
      if (!needsLayout && !moving) return false;
      needsLayout = false;
      camera.updateMatrixWorld();
      model.updateMatrixWorld(true);
      chipGroup.scale.set(1/model.scale.x,1,1/model.scale.z);
      moving = false;
      meshes.forEach(mesh => { mesh.count = 0; });
      shadows.count = 0;
      for (const stack of stacks) group(stack);
      for (const flight of flights) {
        const progress = reduced ? 1.24 : (now-starts.get(flight.id))/tableTime(700);
        moving ||= progress < 1.2;
        group({rows:flight.rows,position:flight.to,pile:true},flight.from,progress);
      }
      for (const mesh of [...meshes,shadows]) mesh.instanceMatrix.needsUpdate = true;
      return moving;
    },
    dispose() {
      for (const mesh of meshes) {
        chipGroup.remove(mesh);
        for (const material of new Set(mesh.material)) {
          material.map.dispose();
          material.dispose();
        }
        mesh.dispose();
      }
      model.remove(chipGroup);
      faceRelief.dispose();
      edgeRelief.dispose();
      shadows.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      geometry.dispose();
    },
  };
}
