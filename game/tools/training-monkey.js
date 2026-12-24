// Training freeze hunt: random real key presses in Training, the game inside a frame; prints errors, permanent hangs, lost keyboard focus and long frames.
// Exit 1 on an error, a hang or lost focus. CHANNEL=msedge HEADED=1 for a real browser and graphics chip.
// Usage: node tools/training-monkey.js <game folder> <seed 0-6 = painter> [seconds] [top]
const { chromium } = require('playwright'), http=require('http'),fs=require('fs'),path=require('path');
const G=process.argv[2],SEED=+process.argv[3],SECS=+process.argv[4]||80,FR=process.argv[5]!=='top';
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/outer'){r.writeHead(200,{'content-type':'text/html'});return r.end('<body style="margin:0"><button id=ob>outer</button><iframe id=f src="/index.html" allow="autoplay;gamepad" style="border:0;width:960px;height:540px"></iframe><button>after</button>')}const f=G+p;if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});fs.createReadStream(f).pipe(r)});
let sd=SEED*7919+1;const rnd=n=>{sd=(Math.imul(sd,1664525)+1013904223)>>>0;return Math.floor(sd/4294967296*n)};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch({channel:process.env.CHANNEL||undefined,headless:!process.env.HEADED,args:['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-features=CalculateNativeWinOcclusion']}),pg=await b.newPage({viewport:{width:980,height:620}});
const log=[];let bad=0;const say=m=>{if(/^(PAGEERROR|MAIN|ERROR|FOCUS|STUCK)/.test(m))bad++;console.log(`[s${SEED}] `+m)};
pg.on('pageerror',e=>say('PAGEERROR '+e.stack.slice(0,500)));pg.on('console',m=>{if(m.type()==='error')say('CONSOLE '+m.text().slice(0,200))});
await pg.addInitScript(()=>{window.LF=[];let l=0;const t=n=>{if(l&&n-l>250)LF.push([Math.round(n-l),typeof scene==='undefined'?'':scene,typeof LES==='undefined'?-1:LES.i,window.ShapeDummy?ShapeDummy.D.act:'']);l=n;requestAnimationFrame(t)};requestAnimationFrame(t)});
await pg.goto('http://localhost:'+srv.address().port+(FR?'/outer':'/'));const f=()=>FR?pg.frames()[1]:pg.mainFrame();
await f().waitForFunction(()=>typeof ShapeDummy!=='undefined'&&typeof CTL!=='undefined'&&scene==='opening',null,{timeout:60000});
await f().evaluate(s=>{CTLMODE.easy=!!(s&1);CTLMODE.known=true;ShapeArcade.A.mode='training';scene='select';pick=s%7;cardOpen=false;window.focus()},SEED);
await pg.mouse.click(480,535);const K=pg.keyboard;
const st=()=>Promise.race([f().evaluate(()=>({scene,paused,cardOpen,bt:bannerT,fr:g.frame,hs:[g.f[0].hs,g.f[1].hs],les:LES.i,tick:LES.tick,id:COACH.id,act:ShapeDummy.D.act,open:ShapeDummy.open,cf:COMFORT.isOpen,busy:FR.busy(),foc:document.hasFocus(),ae:document.activeElement&&(document.activeElement.id||document.activeElement.tagName),mode:ShapeArcade.A.mode,over:g.over,st:[g.f[0].st,g.f[1].st],mv:[g.f[0].mv,g.f[1].mv],err:banner,hid:document.hidden})),new Promise(r=>setTimeout(()=>r(null),8000))]);
const keysF=['KeyA','KeyD','KeyW','KeyS','KeyU','KeyI','KeyJ','KeyK','KeyL','KeyO','Space'];const menu=['Tab','Tab','Escape','KeyP','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','KeyO','KeyC','KeyM','KeyH','KeyE'];
const end=Date.now()+SECS*1000;let same=0,last=-1,n=0,seen={},hist=[];
while(Date.now()<end){n++;const s=await st();if(!s){say('MAIN THREAD HUNG >8s after '+hist.slice(-12));break}
 const kk=s.scene+'/'+(s.act)+'/'+s.id+'/'+(s.open?'menu':s.cf?'cf':s.cardOpen?'card':s.paused?'paused':'run');seen[kk]=(seen[kk]||0)+1;
 if(s.scene==='error'){say('ERROR SCENE '+s.err+' after '+hist.slice(-15));break}
 if(FR&&!s.foc){say('FOCUS LOST '+JSON.stringify(s)+' after '+hist.slice(-6));await f().evaluate(()=>window.focus());await pg.mouse.click(480,535)}
 const run=(s.scene==='fight'&&!s.paused&&!s.cardOpen)||s.scene==='load';
 if(run&&s.fr===last)same++;else same=0;last=s.fr;
 if(same>(s.scene==='load'?60:12)){await pg.waitForTimeout(5000);const q=await st();if(q&&q.fr===s.fr&&q.scene===s.scene&&!q.paused){say('STUCK '+JSON.stringify(q)+' after '+hist.slice(-20));await pg.screenshot({path:path.join(require('os').tmpdir(),`stuck${SEED}.png`)});break}same=0}
 if(['menu','select','ladder','end','lobby','controls'].includes(s.scene)&&!s.cf){if(s.scene==='controls'||s.cardOpen){await K.press('Enter');await pg.waitForTimeout(300);continue}await f().evaluate(p=>{ShapeArcade.A.mode='training';scene='select';pick=p},rnd(7));await K.press('Enter');hist.push('START');continue}
 const inM=s.open||s.cf||s.cardOpen||s.paused,k=inM?menu[rnd(menu.length)]:rnd(8)===0?menu[rnd(menu.length)]:keysF[rnd(keysF.length)];hist.push(k);
 if(!inM&&rnd(3)===0){const d=['KeyA','KeyD','KeyS'][rnd(3)];await K.down(d);await K.press(k,{delay:20+rnd(80)});await K.up(d)}else await K.press(k,{delay:10+rnd(120)});
 if(rnd(25)===0)await f().evaluate(()=>{LES.i=Math.min(LES.text.length,LES.i+1);LES.tick=0;});
}
const lf=await f().evaluate(()=>LF.slice().sort((a,b)=>b[0]-a[0]).slice(0,6)).catch(()=>'x');say((bad?'FAIL ':'PASS ')+'done '+n+' presses; states '+Object.keys(seen).length+'; long '+JSON.stringify(lf));
await b.close();srv.close();process.exit(bad?1:0)})();
