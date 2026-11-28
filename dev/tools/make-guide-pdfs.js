const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();const p=await b.newPage();
for (const f of fs.readdirSync('/home/user/jarvis/tools/docs-src').filter(x=>x.endsWith('.html'))){
 await p.goto('file:///home/user/jarvis/tools/docs-src/'+encodeURIComponent(f));
 await p.pdf({path:'/home/user/jarvis/설치방법/'+f.replace('.html','.pdf'),format:'A4',printBackground:true,margin:{top:'14mm',bottom:'14mm',left:'13mm',right:'13mm'}});
 await p.setViewportSize({width:900,height:1200}); await p.screenshot({path:'/tmp/claude-0/-home-user/6628a4f8-5f09-5b71-afcd-28bfc2d55c68/scratchpad/'+f[0]+'.png',fullPage:false});
}
await b.close();})();
