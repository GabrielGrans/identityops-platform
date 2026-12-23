const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
const browser=await chromium.launch({channel:'chrome'});
try{
 const p=await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.setDefaultTimeout(5000);
 await p.goto(process.argv[2]||pathToFileURL('frontend/public/IdentityOps-Lab.html').href);
 await p.waitForSelector('#queue button');
 async function ask(text,expected){
   await p.fill('#question',text);await p.press('#question','Enter');
   const reply=await p.locator('.reply').last().innerText();
   assert(reply.includes(expected),text+' -> '+reply);
 }
 await ask('Quem tem acessos incompatíveis?','Lia Alves');
 await ask('Qual política fundamenta essa recomendação?','IAM-01');
 await ask('Quem precisa de recertificação?','102 dias');
 await ask('Existem colaboradores desligados com acessos ativos?','Rui Lima');
 await ask('E a política?','IAM-02');
 await ask('O acesso já foi revogado?','Aguardando parecer');
 await p.locator('.reply').last().locator('button').last().click();
 await p.waitForFunction(()=>document.querySelector('.reply:last-child').textContent.includes('agenda clínica')||document.querySelector('.reply:last-child').textContent.includes('humana.'),null,{timeout:72000});
 await ask('Revogue o acesso de Rui','somente leitura');
 await ask('REQ-9999','Não encontrei');
 await ask('Resumo da rodada','pareceres registrados');
 await ask('REQ-0105','Rui Lima');
 await p.locator('.reply').last().locator('button').first().click();
 assert((await p.innerText('#person')).includes('Rui'));
 await p.click('#clearChat');
 assert.equal(await p.locator('.reply').count(),0);
 await p.setViewportSize({width:375,height:850});
 await ask('Qual a política da Lia?','IAM-01');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log('OK',process.argv[2]||'offline');
}finally{await browser.close()}
})()
