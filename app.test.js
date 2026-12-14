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
