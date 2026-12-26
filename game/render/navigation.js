export function edgePan(pointer,width,height,band=34){
  if(!pointer||pointer.x<0||pointer.y<0||pointer.x>width||pointer.y>height)return {x:0,y:0};
  const axis=(p,max)=>p<band?-(1-p/band):p>max-band?1-(max-p)/band:0;
  return {x:axis(pointer.x,width),y:-axis(pointer.y,height)};
}
export const compassBearing=(camera,target)=>Math.atan2(camera.x-target.x,camera.z-target.z);

export function panCameraFromKeys(keys,position,target,dt){
  const right=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
  const back=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
  if(!right&&!back)return;
  const yaw=compassBearing(position,target);
  const step=12*dt/Math.hypot(right,back);
  const dx=(right*Math.cos(yaw)+back*Math.sin(yaw))*step;
  const dz=(back*Math.cos(yaw)-right*Math.sin(yaw))*step;
  position.x+=dx;
  position.z+=dz;
  target.x+=dx;
  target.z+=dz;
}
