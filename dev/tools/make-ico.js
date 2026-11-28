const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const out={};
for (const sz of [16,24,32,48,64,128,256]){
const p=await b.newPage({viewport:{width:sz,height:sz}});
await p.setContent(`<canvas id=c width=${sz} height=${sz}></canvas>`);
out[sz]=await p.evaluate((S)=>{const c=document.getElementById('c').getContext('2d'),C=S/2,k=S/512;
// 둥근 사각 배경
const r=S*.18;c.fillStyle='#03121c';c.beginPath();c.moveTo(r,0);c.arcTo(S,0,S,S,r);c.arcTo(S,S,0,S,r);c.arcTo(0,S,0,0,r);c.arcTo(0,0,S,0,r);c.fill();
c.lineCap='round';
const small=S<=32;
const rings=small?[[180,8,26,.95]]:[[200,24,6,.6],[165,8,18,.95],[130,36,5,.6]];
for(const [rr,n,w,a] of rings){for(let i=0;i<n;i++){const st=i*2*Math.PI/n,len=2*Math.PI/n*.62;c.beginPath();c.arc(C,C,rr*k,st,st+len);c.strokeStyle='rgba(0,229,255,'+a+')';c.lineWidth=Math.max(1,w*k);c.stroke();}}
const g=c.createRadialGradient(C,C,0,C,C,(small?120:100)*k);g.addColorStop(0,'rgba(235,255,255,1)');g.addColorStop(.45,'rgba(0,229,255,.9)');g.addColorStop(1,'rgba(0,229,255,0)');
c.fillStyle=g;c.beginPath();c.arc(C,C,(small?120:100)*k,0,7);c.fill();
return document.getElementById('c').toDataURL('image/png').split(',')[1];},sz);await p.close();}
require('fs').writeFileSync(process.argv[2],JSON.stringify(out));await b.close();})();
