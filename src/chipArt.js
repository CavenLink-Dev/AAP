import {DENOMINATIONS} from './chipRack.js';

// Each rim has its own pattern so the chips are distinguishable by shape as well as colour.
const DESIGNS = [
  {base:'#26262d', center:'#151419', inlay:'#f4c65f', repeats:6, marks:[[-.17,.095],[.07,.095]]},
  {base:'#bb7f16', center:'#63400e', inlay:'#fff0c5', repeats:8, marks:[[-.20,.40]]},
  {base:'#237352', center:'#103d31', inlay:'#e4ffdf', repeats:5, marks:[[-.27,.54]]},
  {base:'#ab2a36', center:'#60151f', inlay:'#ffe0d4', repeats:6, marks:[[-.21,.42]]},
  {base:'#315fa4', center:'#152f60', inlay:'#e8f3ff', repeats:8, marks:[[-.17,.10],[.07,.10]]},
  {base:'#717782', center:'#333944', inlay:'#f1f3f5', repeats:10, marks:[[-.11,.22]]},
  {base:'#63388c', center:'#351b51', inlay:'#ffd388', repeats:4, marks:[[-.31,.14],[-.13,.26],[.17,.14]]},
  {base:'#2b858b', center:'#174c56', inlay:'#d9f6ff', repeats:6, marks:[[-.28,.31],[.13,.15]]},
];

const TURN = 2*Math.PI;
const ART_SIZE = 128;
const CENTER = ART_SIZE/2;

function ring(ctx,radius,width,color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(CENTER,CENTER,radius,0,TURN);
  ctx.stroke();
}

function inlays({inlay,repeats,marks},draw) {
  for (let group=0;group<repeats;group++) {
    for (const [offset,width] of marks) draw((group+.5+offset)/repeats,width/repeats,inlay);
  }
}

function grain(ctx,height,seed) {
  const flecks = height*7;
  // Repeat the same clay texture on the 3D model and the fallback art.
  for (const ink of ['#fff9e31c','#160d1c24']) {
    ctx.fillStyle = ink;
    for (let dot=0;dot<flecks;dot++) {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      const x = (seed >>> 24)/2;
      const y = ((seed >>> 14)&1023)*height/1024;
      ctx.fillRect(x,y,.38+(seed&3)*.19,.48);
    }
  }
}

function rimImpressions(ctx) {
  for (let mark=0;mark<24;mark++) {
    ctx.save();
    ctx.translate(CENTER,CENTER);
    ctx.rotate(mark*TURN/24);
    ctx.fillStyle = '#20171062';
    ctx.fillRect(-1.25,-57.3,2.5,5.1);
    ctx.fillStyle = '#fff0d137';
    ctx.fillRect(.55,-57.3,.7,5.1);
    ctx.restore();
  }
}

export function paintChipFace(ctx,index) {
  const design = DESIGNS[index];
  ctx.fillStyle = design.base;
  ctx.fillRect(0,0,ART_SIZE,ART_SIZE);

  const outer = ctx.createLinearGradient(22,10,107,125);
  outer.addColorStop(0,'#fff2d744');
  outer.addColorStop(.38,'#fff2d707');
  outer.addColorStop(1,'#0c090979');
  ctx.fillStyle = outer;
  ctx.fillRect(0,0,ART_SIZE,ART_SIZE);

  inlays(design,(start,width,color) => {
    const a = start*TURN;
    const b = (start+width)*TURN;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(CENTER,CENTER,69,a,b);
    ctx.arc(CENTER,CENTER,49,b-.01,a+.01,true);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = design.center;
  ctx.beginPath();
  ctx.arc(CENTER,CENTER,42,0,TURN);
  ctx.fill();
  grain(ctx,ART_SIZE,index+31);
  rimImpressions(ctx);
  ring(ctx,60.5,.9,'#fff3d35e');
  ring(ctx,48,2,'#100a0890');
  ring(ctx,45.4,1.35,design.inlay);
  ring(ctx,41.5,.85,'#fff9e378');
  ring(ctx,39,.65,'#0a090a94');

  const value = DENOMINATIONS[index] === .5 ? '½' : String(DENOMINATIONS[index]);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 8px system-ui,sans-serif';
  ctx.fillStyle = design.inlay;
  ctx.fillText('AFTER HOURS',CENTER,37,52);
  ctx.fillText('PLAY CHIPS',CENTER,92,51);
  ctx.font = '800 41px system-ui,sans-serif';
  ctx.fillStyle = '#0a090ab3';
  ctx.fillText(value,CENTER,67,72);
  ctx.fillStyle = '#fffbf0';
  ctx.fillText(value,CENTER,65,72);
}

export function paintChipEdge(ctx,index) {
  const design = DESIGNS[index];
  const height = 16;
  ctx.fillStyle = design.base;
  ctx.fillRect(0,0,ART_SIZE,height);
  inlays(design,(start,width,color) => {
    ctx.fillStyle = color;
    ctx.fillRect(start*ART_SIZE,0,width*ART_SIZE,height);
  });
  const bevel = ctx.createLinearGradient(0,0,0,height);
  bevel.addColorStop(0,'#21191e8b');
  bevel.addColorStop(.16,'#fff2d943');
  bevel.addColorStop(.48,'#fff1d70b');
  bevel.addColorStop(.76,'#1a111a22');
  bevel.addColorStop(1,'#100912a8');
  ctx.fillStyle = bevel;
  ctx.fillRect(0,0,ART_SIZE,height);
  grain(ctx,height,index+94);
}

export function paintChipRelief(ctx,face) {
  const height = face ? ART_SIZE : 16;
  ctx.fillStyle = '#828282';
  ctx.fillRect(0,0,ART_SIZE,height);
  if (face) {
    ring(ctx,60,1.3,'#a4a4a4');
    ring(ctx,47.6,1.4,'#4b4b4b');
    ring(ctx,44.4,1.2,'#aeaeae');
    ring(ctx,40.3,.9,'#555');
  } else {
    ctx.fillStyle = '#a8a8a8';
    ctx.fillRect(0,2,ART_SIZE,1);
    ctx.fillStyle = '#656565';
    ctx.fillRect(0,height-2,ART_SIZE,1);
  }
  grain(ctx,height,997);
}

const illustrations = [];

export function chipIllustration(index) {
  if (illustrations[index]) return illustrations[index];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 158;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Project the same rim artwork as the 3D mesh into a shallow side wall.
  const edge = document.createElement('canvas');
  edge.width = 256;
  edge.height = 16;
  const edgeContext = edge.getContext('2d');
  edgeContext.scale(2,1);
  paintChipEdge(edgeContext,index);
  const x = 128, y = 70, rx = 123, ry = 66, depth = 15;
  for (let column=5;column<251;column++) {
    const cos = (column+.5-x)/rx;
    const angle = Math.acos(cos);
    const front = y+ry*Math.sin(angle);
    ctx.drawImage(edge,Math.floor(angle/TURN*256),0,1,edge.height,column,front-1,1,depth);
  }

  ctx.translate(x,y);
  ctx.scale(rx/CENTER,ry/CENTER);
  ctx.translate(-CENTER,-CENTER);
  ctx.beginPath();
  ctx.arc(CENTER,CENTER,CENTER,0,TURN);
  ctx.clip();
  paintChipFace(ctx,index);
  illustrations[index] = canvas.toDataURL();
  return illustrations[index];
}
