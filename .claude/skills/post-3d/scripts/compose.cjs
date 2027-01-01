// node compose.cjs page.html out.png [w h] : lays sharp type over the render (Arabic shaping by Chromium)
const{chromium}=require('playwright'),path=require('path');const[,,f,o,w=1080,h=1350]=process.argv;(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:+w,height:+h}});
p.on('requestfailed',r=>console.log('MISSING',r.url()));await p.goto('file://'+path.resolve(f));await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
const bad=await p.evaluate(()=>[...document.querySelectorAll('[data-t]')].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight}).map(e=>e.textContent.slice(0,30)));if(bad.length)console.log('OUTSIDE FRAME',bad);
await p.screenshot({path:o});await b.close()})()
