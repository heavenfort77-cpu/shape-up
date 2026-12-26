const { chromium } = require('playwright'); const fs=require('fs'),path=require('path');
const [,,dir,out]=process.argv;
(async()=>{const web=await require(path.join(path.resolve(dir),'tools/serve.js'))(path.join(path.resolve(dir),'index.html'),path.resolve(dir));const b=await chromium.launch();
const jobs=[['swirl','RISE2',480],['swirl','SUPER3',480],['constellation','SUPER3',480],['constellation','SUPER3',800],['constellation','BACK2',530],['grid','BACK2',440],['dot','BACK2',460]];
const by={};jobs.forEach(j=>(by[j[0]]=by[j[0]]||[]).push(j));
await Promise.all(Object.keys(by).map(async id=>{const pg=await b.newPage({viewport:{width:960,height:540}});
await pg.goto(web.url);await pg.waitForFunction(()=>typeof FR==='object');await pg.evaluate(()=>FR.all());
await pg.evaluate(id=>{pick=P.findIndex(p=>p.id===id);cpu=id==='swirl'?1:0;FXART.want(id,P[cpu].id,null);ShapeArcade.steps=()=>{};S.resetRound(g,pick,cpu);loadStage(P[STAGEI=cpu].id,P[pick].id,P[cpu].id);newRound();scene='fight';},id);
await pg.waitForFunction(()=>{if(STG.winReady>=4&&STG.winBuilt<4)stageBuildStep();return STG.ready>=4&&STG.winBuilt>=4;},null,{timeout:60000});await pg.waitForTimeout(1500);await pg.waitForFunction(()=>FXART.ready());
for(const [,k,fx] of by[id]){const r=await pg.evaluate(([k,fx])=>{window.requestAnimationFrame=()=>0;const i0=S.makeInput(),i1=S.makeInput();S.resetRound(g,pick,cpu);newRound();scene='fight';bannerT=0;const a=g.f[0];a.x=330;g.f[1].x=fx;for(let i=0;i<90;i++)camUpdate(1);a.st=S.ST.MOVE;a.mv=S.MV[k];a.mf=0;a.face=1;
const log=[];let live=0,shot='',mid='';for(let n=0;n<300;n++){SIM_STEP(g,i0,i1);bannerT=0;stageTiles(1/60);camUpdate(1/60);const p=(g.shots||g.proj||g.pr||[]).find((q,i)=>FXART.shown(q,i,g.frame,g.f[1].st)&&q.owner===0&&q.life!==0);if(p){live++;if(p.fuse>0&&!mid){draw();mid=document.querySelector('canvas').toDataURL('image/jpeg',.9);}if(!(p.fuse>0)){log.push(p.life);if(!shot||(k==='BACK2'&&g.f[0].p.id==='constellation'&&log.length===12)){draw();shot=document.querySelector('canvas').toDataURL('image/jpeg',.9);}}}}
return [log.length,live,shot,mid,Object.keys(g).join()]},[k,fx]);console.log(id,k,fx,'painted frames',r[0],'live',r[1],r[1]?'':r[4]);if(r[2])fs.writeFileSync(`${out}/m_${id}_${k}_${fx}.jpg`,Buffer.from(r[2].split(',')[1],'base64'));}
await pg.close();}));await b.close();web.close();})().catch(e=>{console.log('ERR',e.message.slice(0,400));process.exit(1)});
