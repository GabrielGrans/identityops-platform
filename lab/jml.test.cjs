const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
const db=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'reviewtest-')),'test.db');
let server;
async function start(page){
 server=spawn('python',['lab/serve.py'],{env:{...process.env,LAB_NO_OPEN:'1',IAM_LAB_DB:db}});
 server.stderr.pipe(process.stderr);
 const [url]=await require('events').once(server.stdout,'data');
 await page.goto(url.toString().trim());
 await page.waitForSelector('#queue button');
}
(async()=>{
const browser=await chromium.launch({channel:'chrome'});
try{
const p=await browser.newPage({viewport:{width:390,height:844}});
p.setDefaultTimeout(6500);
p.on('pageerror',e=>console.error(e.message));
for(const local of [false,true]){
 if(local)await start(p);
 else await p.goto(require('url').pathToFileURL(path.resolve('frontend/public/IdentityOps-Lab.html')).href);
 await p.click('#enterJML');
 for(const [i,choice,expected] of [[0,'Aprovar',1],[1,'Aprovar',2],[2,'Aprovar',0],[2,'Recusar',2]]){
  await p.locator('#jlPaths button').nth(i).click();
  await p.waitForSelector('#jlForm');
  await p.selectOption('#jlChoice',choice);
  await p.fill('#jlReason','Conferência do perfil e do vínculo');
  await p.click('#jlForm button');
  await p.waitForSelector('#jlResult strong');
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#jlExport')]);
  const r=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(r.decision.access.length,expected);
  assert.equal(r.decision.choice,choice);
  assert.equal(r.plan.kind,['Joiner','Mover','Leaver'][i]);
  if(i===1)assert.deepEqual(r.decision.access,['Portal interno','Agenda clínica']);
  if(i===2)assert.equal(r.decision.account,choice==='Aprovar'?'Desabilitada':'Ativa');
  assert(await p.locator('#jlForm').isHidden());
 }
 assert.equal(await p.locator('#jlList option').count(),4);
 if(local){
  server.kill();await start(p);await p.click('#enterJML');
  await p.waitForSelector('#jlResult strong');
  assert.equal(await p.locator('#jlList option').count(),4);
 }
 console.log(local?'SQLite restart OK':'Offline OK',await p.evaluate(()=>document.documentElement.scrollWidth));
}
}finally{server?.kill();await browser.close()}
})();
