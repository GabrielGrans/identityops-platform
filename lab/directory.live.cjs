const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const server=spawn('python',['-c',"import webbrowser;webbrowser.open=lambda *a:None;exec(open('serve.py',encoding='utf8').read())"],{cwd:'lab',env:{...process.env,LAB_NO_OPEN:''}});
(async()=>{
let browser;
try{
 let startup='';
 for await(const data of server.stdout){
  startup+=data.toString();
  if(startup.includes('http://'))break;
 }
 const url=startup.match(/http:\/\/127\.0\.0\.1:\d+\//)[0];
 const code=startup.match(/: (\d{8})/)[1];
 browser=await chromium.launch({channel:'chrome'});
 const p=await browser.newPage();
 p.setDefaultTimeout(10000);
 await p.goto(url);
 await p.click('#enterDir');
 await p.fill('#pin',code);
 await p.click('#unlock button');
 await p.waitForSelector('#directoryOutput strong',{timeout:145000});
 await p.locator('#dirTools button').first().click();
 assert((await p.innerText('#directoryOutput')).includes('U-'));
 await p.locator('#directoryOutput button').first().click();
 await p.locator('#dirTools button').nth(1).click();
 assert((await p.innerText('#directoryOutput')).includes('G-'));
 await p.click('#refreshDir');
 await p.waitForFunction(()=>document.querySelector('#directoryOutput').textContent.includes('Mudanças observadas'),null,{timeout:145000});
 assert.equal(await p.locator('#riskCards strong').count(),6);
 if(await p.isEnabled('#riskAI')){
  await p.click('#riskAI');
  await p.waitForFunction(()=>!document.querySelector('#report').disabled,null,{timeout:80000});
  console.log('Model:',(await p.innerText('#riskNote')).split(' ').slice(0,3).join(' '));
  assert(!(await p.innerText('#riskNote')).includes('possível consultar'));
 }
 const waitDownload=p.waitForEvent('download');
 await p.click('#report');
 const file=await (await waitDownload).path();
 const report=require('node:fs').readFileSync(file,'utf8');
 assert(!/[UG]-[0-9A-F]{10}|<script|@[^m]/.test(report));
 assert(report.includes('Relatório de revisão'));
 await p.click('#exitDir');assert.equal(await p.innerText('#riskCards'),'');assert.equal(await p.innerText('#directoryOutput'),'');
 assert(await p.isVisible('#assistant'));
 console.log('Directory live UI OK');
}finally{server.kill();await browser?.close()}
})()
