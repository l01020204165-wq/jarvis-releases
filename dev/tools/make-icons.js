const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
for (const [n,sz] of [['icon-192',192],['icon-512',512],['apple-touch-icon',180]]){
const p=await b.newPage({viewport:{width:sz,height:sz}});
await p.setContent(`<body style="margin:0;background:#020a12"><canvas id=c width=${sz} height=${sz}></canvas></body>`);
const data=await p.evaluate((S)=>{const c=document.getElementById('c').getContext('2d'),C=S/2,k=S/512;
c.fillStyle='#020a12';c.fillRect(0,0,S,S);
const g0=c.createRadialGradient(C,C,0,C,C,S*.5);g0.addColorStop(0,'rgba(0,140,200,.35)');g0.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g0;c.fillRect(0,0,S,S);
c.lineCap='round';
for(const [r,n,w,a] of [[170,24,3,.55],[140,8,10,.9],[110,36,3,.6]]){for(let i=0;i<n;i++){const st=i*2*Math.PI/n,len=2*Math.PI/n*.6;c.beginPath();c.arc(C,C,r*k,st,st+len);c.strokeStyle='rgba(0,229,255,'+a+')';c.lineWidth=w*k;c.stroke();}}
const g=c.createRadialGradient(C,C,0,C,C,85*k);g.addColorStop(0,'rgba(230,255,255,1)');g.addColorStop(.4,'rgba(0,229,255,.85)');g.addColorStop(1,'rgba(0,229,255,0)');
c.fillStyle=g;c.beginPath();c.arc(C,C,85*k,0,7);c.fill();
return document.getElementById('c').toDataURL('image/png').split(',')[1];},sz);
require('fs').writeFileSync('/home/user/jarvis/public/'+n+'.png',Buffer.from(data,'base64'));await p.close();}
await b.close();})();
