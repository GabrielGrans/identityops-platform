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
p.setDefaultTimeout(4500);
p.on('pageerror',e=>console.error(e.message));
await start(p);
await p.click('#enterIGA');
await p.fill('#igName','Campanha piloto');
await p.click('#igNew button');
for(let i=1;i<=10;i++){
 await p.waitForSelector('#igChoice');
 assert.equal(await p.locator('#igChoice option').count(),i<=6?2:3);
 await p.selectOption('#igChoice',i<=8?'Revogar':'Manter');
 await p.fill('#igReason','Parecer de teste '+i);
 await p.click('#igSubmit');
 await p.waitForFunction(n=>document.querySelectorAll('#igEvents article').length===n,i);
}
p.once('dialog',d=>d.accept());
await p.click('#igClose');
await p.waitForFunction(()=>document.querySelector('#igSelect').textContent.includes('Encerrada'));
const [file]=await Promise.all([p.waitForEvent('download'),p.click('#igExport')]);
const report=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
assert.deepEqual(report.users.map(u=>u.advice.action),['Revogar','Revogar','Revogar','Revisar','Manter']);
assert.equal(report.metrics.comparable,1);
assert.equal(report.metrics.aligned,1);
assert.equal(report.metrics.pending,0);
assert.ok(report.metrics.meanWaitSeconds>=0);
assert.ok(report.finished && report.simulation);
assert.equal(report.events.length,10);
server.kill();
await p.setViewportSize({width:390,height:840});
await start(p);
await p.click('#enterIGA');
await p.waitForSelector('#igEvents article');
assert.equal(await p.locator('#igEvents article').count(),10);
console.log('Mobile width',await p.evaluate(()=>document.documentElement.scrollWidth),'IGA OK');
}finally{server?.kill();await browser.close()}
})();
