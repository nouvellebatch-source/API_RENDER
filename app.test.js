const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const {makeHandler} = require('./app');

test('desafío y firma; solo reenvía eventos válidos y refleja fallo de n8n', async t => {
  let calls = 0, succeeds = true;
  const server = http.createServer(makeHandler({verifyToken:'test',appSecret:'secret',endpoint:'https://example.test/webhook',token:'secret',allowedHost:'example.test'}, async () => { calls++; return succeeds; }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/webhook`;
  let health = await fetch(`http://127.0.0.1:${server.address().port}/healthz`); assert.equal(health.status,200); assert.deepEqual(await health.json(),{status:'ok'});
  let r = await fetch(url+'?hub.mode=subscribe&hub.verify_token=test&hub.challenge=123'); assert.equal(await r.text(),'123');
  r = await fetch(url+'?hub.mode=subscribe&hub.verify_token=incorrecto&hub.challenge=123'); assert.equal(r.status,403);
  const body = JSON.stringify({object:'whatsapp_business_account',entry:[]});
  const sig = 'sha256='+crypto.createHmac('sha256','secret').update(body).digest('hex');
  r = await fetch(url,{method:'POST',body}); assert.equal(r.status,403); assert.equal(calls,0);
  r = await fetch(url,{method:'POST',headers:{'x-hub-signature-256':sig},body}); assert.equal(r.status,200); assert.equal(calls,1);
  succeeds = false; r = await fetch(url,{method:'POST',headers:{'x-hub-signature-256':sig},body}); assert.equal(r.status,503);
});

test('entrega firmada al CRM antes de n8n, con reintentos ante fallo', async t => {
  const calls=[]; let crmOk=true;
  const config={verifyToken:'test',appSecret:'secret',endpoint:'https://n8n.test/webhook',token:'secret',allowedHost:'n8n.test',crmEndpoint:'https://crm.test/api/webhooks/meta',crmAllowedHost:'crm.test'};
  const server=http.createServer(makeHandler(config,async()=>{calls.push('n8n');return true},async (_config,body,signature)=>{calls.push('crm');assert.equal(body.toString(),payload);assert.equal(signature,sig);return crmOk}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
  const url=`http://127.0.0.1:${server.address().port}/webhook`;
  const payload=JSON.stringify({object:'whatsapp_business_account',entry:[]});
  const sig='sha256='+crypto.createHmac('sha256','secret').update(payload).digest('hex');
  let response=await fetch(url,{method:'POST',headers:{'x-hub-signature-256':sig},body:payload});
  assert.equal(response.status,200);assert.deepEqual(calls,['crm','n8n']);
  calls.length=0;crmOk=false;
  response=await fetch(url,{method:'POST',headers:{'x-hub-signature-256':sig},body:payload});
  assert.equal(response.status,503);assert.deepEqual(calls,['crm']);
  calls.length=0;
  response=await fetch(url,{method:'POST',headers:{'x-hub-signature-256':'sha256=invalid'},body:payload});
  assert.equal(response.status,403);assert.deepEqual(calls,[]);
});

test('configuración parcial del CRM no entrega a n8n', async t => {
  let calls=0;
  const config={appSecret:'secret',endpoint:'https://n8n.test/webhook',token:'secret',allowedHost:'n8n.test',crmEndpoint:'https://crm.test/api/webhooks/meta'};
  const server=http.createServer(makeHandler(config,async()=>{calls++;return true}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
  const payload=JSON.stringify({object:'whatsapp_business_account',entry:[]});
  const sig='sha256='+crypto.createHmac('sha256','secret').update(payload).digest('hex');
  const response=await fetch(`http://127.0.0.1:${server.address().port}/webhook`,{method:'POST',headers:{'x-hub-signature-256':sig},body:payload});
  assert.equal(response.status,503);assert.equal(calls,0);
});
