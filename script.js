const canvas = document.getElementById("sandbox");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("status");
const leftPortal = document.getElementById("leftPortal");
const rightPortal = document.getElementById("rightPortal");
const id = crypto.randomUUID();
document.getElementById("windowId").textContent = id.slice(0, 8);
const channel = new BroadcastChannel("portaltab-sync");
const RADIUS = 18, HEARTBEAT_INTERVAL = 400, PEER_TIMEOUT = 1500;
let peer = null, ball = null, dragging = false, dragStart = null, pointer = null;
let lastFrame = 0, animationId, activeSide = null, lastTransfer = null;
let startupTimer;
let activePointer = null;
function getWindowBounds() {
  return {id, x: window.screenX + (window.outerWidth-window.innerWidth)/2,
    y: window.screenY + window.outerHeight-window.innerHeight,
    width: window.innerWidth, height: window.innerHeight, timestamp: Date.now()};
}
function send(type, data={}) { channel.postMessage({type, sender:id, ...data}); }
function broadcastPresence() { send("HEARTBEAT", {bounds:getWindowBounds()}); }
function resizeCanvas() {
  const dpr=window.devicePixelRatio||1;
  canvas.width=window.innerWidth*dpr; canvas.height=window.innerHeight*dpr;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if(ball){ball.x=Math.max(RADIUS,Math.min(ball.x,innerWidth-RADIUS));ball.y=Math.max(RADIUS,Math.min(ball.y,innerHeight-RADIUS));}
  broadcastPresence();
}
function createBall(){return {x:innerWidth/2,y:innerHeight/2,vx:0,vy:0,radius:RADIUS};}
function updatePortalStatus(){
  activeSide=null;
  if(peer && Date.now()-peer.lastSeen<PEER_TIMEOUT){
    const local=getWindowBounds(), remote=peer.bounds;
    const side=remote.x+remote.width/2>local.x+local.width/2?"right":"left";
    const gap=side==="right"?remote.x-(local.x+local.width):local.x-(remote.x+remote.width);
    const overlap=Math.min(local.y+local.height,remote.y+remote.height)-Math.max(local.y,remote.y);
    if(overlap>RADIUS*2) activeSide=side; // Logical portal: allow a gap between windows.
    statusText.textContent="Connected ("+remote.id.slice(0,8)+") — "+(activeSide ? activeSide+" portal" : "align windows vertically");
    statusText.style.color="#4ade80";
  } else {peer=null;statusText.textContent="Disconnected";statusText.style.color="#f87171";}
  leftPortal.classList.toggle("active",activeSide==="left");
  rightPortal.classList.toggle("active",activeSide==="right");
}
channel.onmessage=function(event){
  const msg=event.data;
  if(!msg || msg.sender===id)return;
  if(msg.type==="HEARTBEAT"){
    peer={bounds:msg.bounds,lastSeen:Date.now()};updatePortalStatus();
  }
  if(msg.type==="HANDOFF" && msg.target===id && msg.transferId!==lastTransfer){
    lastTransfer=msg.transferId;
    const bounds=getWindowBounds();
    ball={x:msg.x,y:msg.screenY-bounds.y,vx:msg.vx,vy:msg.vy,radius:RADIUS};
    ball.y=Math.max(RADIUS,Math.min(ball.y,innerHeight-RADIUS));dragging=false;
  }
  if(msg.type==="RESET"){ball=null;dragging=false;}
  if(msg.type==="GOODBYE" && peer && peer.bounds.id===msg.sender){peer=null;updatePortalStatus();}
};
function transferBall(side){
  if(!ball||!peer)return false;
  const local=getWindowBounds(), remote=peer.bounds, screenY=local.y+ball.y;
  // Clamp to the receiver viewport if the windows are vertically offset.
  const entryScreenY=Math.max(remote.y+RADIUS,Math.min(screenY,remote.y+remote.height-RADIUS));
  const outgoing={target:remote.id,transferId:crypto.randomUUID(),
    x:side==="right"?RADIUS+2:remote.width-RADIUS-2,screenY:entryScreenY,vx:ball.vx,vy:ball.vy};
  ball=null;dragging=false;send("HANDOFF",outgoing);return true;
}
function updatePhysics(dt){
  if(!ball||dragging)return;
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
  if(ball.y<=RADIUS){ball.y=RADIUS;ball.vy=Math.abs(ball.vy);}
  if(ball.y>=innerHeight-RADIUS){ball.y=innerHeight-RADIUS;ball.vy=-Math.abs(ball.vy);}
  if(ball.x<=RADIUS&&ball.vx<0){
    if(activeSide==="left"&&transferBall("left"))return;
    ball.x=RADIUS;ball.vx=Math.abs(ball.vx);
  }
  if(ball.x>=innerWidth-RADIUS&&ball.vx>0){
    if(activeSide==="right"&&transferBall("right"))return;
    ball.x=innerWidth-RADIUS;ball.vx=-Math.abs(ball.vx);
  }
}
function drawBall(){
  if(!ball)return;
  ctx.save();ctx.shadowBlur=25;ctx.shadowColor="#38bdf8";
  const g=ctx.createRadialGradient(ball.x-5,ball.y-6,2,ball.x,ball.y,RADIUS);
  g.addColorStop(0,"#fff");g.addColorStop(.35,"#7dd3fc");g.addColorStop(1,"#0284c7");
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(ball.x,ball.y,RADIUS,0,Math.PI*2);ctx.fill();ctx.restore();
  if(dragging&&pointer){ctx.beginPath();ctx.moveTo(ball.x,ball.y);ctx.lineTo(pointer.x,pointer.y);ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.stroke();ctx.setLineDash([]);}
}
function animate(timestamp){
  if(!lastFrame)lastFrame=timestamp;
  const dt=Math.min((timestamp-lastFrame)/1000,.05);lastFrame=timestamp;
  updatePhysics(dt);ctx.clearRect(0,0,innerWidth,innerHeight);drawBall();
  animationId=requestAnimationFrame(animate);
}
// Drag from anywhere on the canvas to launch the ball. If this window
// is empty, a new ball is spawned at the pointer (and the peer is cleared).
canvas.addEventListener("pointerdown",e=>{
  if(e.button!==0 || dragging)return;
  if(!ball){
    clearTimeout(startupTimer);send("RESET");
    ball={x:Math.max(RADIUS,Math.min(e.clientX,innerWidth-RADIUS)),y:Math.max(RADIUS,Math.min(e.clientY,innerHeight-RADIUS)),vx:0,vy:0,radius:RADIUS};
  }
  dragging=true;activePointer=e.pointerId;dragStart={x:e.clientX,y:e.clientY};pointer={...dragStart};
  canvas.setPointerCapture(e.pointerId);e.preventDefault();
});
canvas.addEventListener("pointermove",e=>{if(dragging && e.pointerId===activePointer)pointer={x:e.clientX,y:e.clientY};});
canvas.addEventListener("pointerup",e=>{
  if(!dragging||!ball||e.pointerId!==activePointer)return;
  ball.vx=(e.clientX-dragStart.x)*5;ball.vy=(e.clientY-dragStart.y)*5;
  const speed=Math.hypot(ball.vx,ball.vy),max=1800;
  if(speed>max){ball.vx*=max/speed;ball.vy*=max/speed;}
  dragging=false;pointer=null;
});
canvas.addEventListener("pointercancel",()=>{dragging=false;pointer=null;activePointer=null;});
window.addEventListener("blur",()=>{dragging=false;pointer=null;activePointer=null;});
canvas.addEventListener("lostpointercapture",()=>{dragging=false;pointer=null;activePointer=null;});
document.getElementById("reset").addEventListener("click",()=>{clearTimeout(startupTimer);send("RESET");ball=createBall();dragging=false;pointer=null;});
const heartbeatTimer=setInterval(()=>{broadcastPresence();updatePortalStatus();},HEARTBEAT_INTERVAL);
window.addEventListener("resize",resizeCanvas);
window.addEventListener("beforeunload",()=>{
  send("GOODBYE");clearInterval(heartbeatTimer);clearTimeout(startupTimer);cancelAnimationFrame(animationId);channel.close();
});
resizeCanvas();broadcastPresence();
startupTimer=setTimeout(()=>{if(!peer)ball=createBall();},500);
animationId=requestAnimationFrame(animate);
