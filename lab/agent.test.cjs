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
const p=await browser.newPage();
p.setDefaultTimeout(6500);
p.on('pageerror',e=>console.error(e.message));
for(const local of [false,true]){
 if(local)await start(p);
 else await p.goto(require('url').pathToFileURL(path.resolve('frontend/public/IdentityOps-Lab.html')).href);
 await p.waitForSelector('#signals article');
 assert.equal(await p.locator('#signals article').count(),2);
 await p.locator('#signals button').first().click();
 assert.equal(await p.innerText('#ref'),'REQ-0105');
 assert.match(await p.innerText('#execStats'),/—/);
 for(let i=0;i<5;i++){
  await p.locator('#queue button').nth(i).click();
  if(i===3)await p.fill('#request','Solicito acesso diferente do previsto');
  await p.click('#routeTicket');
  await p.locator('#agentQueue button').nth(i).waitFor();
  assert((await p.innerText('#agentResult')).includes('IAM-0'+(i+1)));
  if(i===3)assert(!(await p.innerText('#action')).includes('Solicitar aprovação'));
 }
 if(local){server.kill();await start(p)}
 await p.locator('#agentQueue button').nth(4).waitFor();
 await p.locator('#agentQueue button').first().click();
 await p.fill('#reason','Conflito de funções verificado');
 await p.selectOption('#action',{index:3});
 await p.click('#decision .primary');
 await p.waitForSelector('#history summary');
 assert.equal(await p.locator('#agentQueue button').count(),4);
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#download')]);
 const [r]=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
 assert.equal(r.agent.source,'IAM-01');
 assert.equal(r.agent.owner,'Responsável financeiro');
 assert.equal(r.agent.proposal,r.action);
 const [dashboard]=await Promise.all([p.waitForEvent('download'),p.click('#execExport')]);
 const {metrics}=JSON.parse(fs.readFileSync(await dashboard.path(),'utf8'));
 assert.equal(metrics.pendingAlerts,1);
 assert.equal(metrics.timed,1);
 assert.equal(metrics.awaitingReview,4);
 assert.ok(Number.isFinite(metrics.meanElapsedMs));
 assert.equal(metrics.routed,5);
 console.log(local?'SQLite OK':'Offline OK');
}
}finally{server?.kill();await browser.close()}
})();
