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
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>console.log(e));
 await start(p);
 await p.fill('#reason','Exemplo de validação');
 await p.click('#decision .primary');
 await p.waitForSelector('#history summary');
 await p.locator('#history summary').click();
 assert((await p.innerText('#history')).includes('IAM-01'));
 server.kill();
 await start(p);
 assert((await p.innerText('#message')).includes('Exemplo de validação'));
 p.once('dialog',d=>d.accept());await p.click('#reset');
 await p.waitForFunction(()=>document.querySelector('#cycle').value==='2');
 await p.selectOption('#cycle','1');
 await p.waitForSelector('#history summary');
 assert(await p.locator('#decision').isHidden());
 await p.locator('#queue button').nth(2).click();
 assert(await p.locator('#decision').isHidden());
 assert(await p.locator('#ask').isDisabled());
 console.log('Save, restart, archive, read-only OK');
}finally{server?.kill();await browser.close()}
})()

