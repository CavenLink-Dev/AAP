// Match the felt mesh and inset the edge by the chip's footprint.
export function insideFelt(x,z,marginX,marginZ,blackjack) {
  const width = 5.29-marginX;
  const depth = 3.17-marginZ;
  const power = blackjack ? .87 : .90;
  const reach = Math.hypot(Math.pow(Math.abs(x/width),1/.82),Math.pow(Math.abs(z/depth),1/power));
  const scale = 1 / Math.max(1,reach);
  return [x*scale,Math.max(blackjack ? -3.17*.52+marginZ : -depth,z*scale)];
}

export function chipClusterCenter(x,z,extentX,extentZ,marginX,marginZ,blackjack) {
  const farX = x+(x < 0 ? -extentX : extentX);
  const farZ = z+(z < 0 ? -extentZ : extentZ);
  const [edgeX,edgeZ] = insideFelt(farX,farZ,marginX,marginZ,blackjack);
  return [x+(edgeX-farX),z+(edgeZ-farZ)];
}

function bounce(t,start,duration,height) {
  const phase = Math.max(0,Math.min(1,(t-start)/duration));
  return 4*height*phase*(1-phase);
}

export function chipSlide(fraction) {
  const t = Math.max(0,Math.min(1,fraction));
  // Constant friction slows the slide. Each bounce dissipates most of its energy.
  const slide = t*(2-t);
  const lift = bounce(t,0,.36,.037)+bounce(t,.36,.19,.008);
  return {slide,lift,tilt:lift ? lift*2.3*Math.cos(t*Math.PI*5) : 0};
}
