'use strict';
const http = require('node:http');
const crypto = require('node:crypto');

const LIMIT = 1024 * 1024;
function safeEqual(a, b) {
  const x = Buffer.from(a || ''), y = Buffer.from(b || '');
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}
function makeHandler(config, relay = defaultRelay, crmRelay = defaultCrmRelay) {
  return async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/healthz' && req.method === 'GET') {
      res.writeHead(200, {'Content-Type':'application/json'}).end('{"status":"ok"}');
      return;
    }
    if (url.pathname !== '/' && url.pathname !== '/webhook') { res.writeHead(404).end(); return; }
    if (req.method === 'GET') {
      if (url.searchParams.get('hub.mode') === 'subscribe' && safeEqual(url.searchParams.get('hub.verify_token'), config.verifyToken) && url.searchParams.get('hub.challenge')) {
        res.writeHead(200, {'Content-Type':'text/plain'}).end(url.searchParams.get('hub.challenge'));
      } else res.writeHead(403).end();
      return;
    }
    if (req.method !== 'POST') { res.writeHead(405).end(); return; }
    console.log('webhook_post_received');
    const missing = ['appSecret','endpoint','token','allowedHost'].filter(key => !config[key]);
    if (missing.length) { console.log('webhook_config_missing', missing.join(',')); res.writeHead(503).end(); return; }
    let chunks = [], size = 0;
    try {
      for await (const chunk of req) { size += chunk.length; if (size > LIMIT) { res.writeHead(413).end(); return; } chunks.push(chunk); }
      const body = Buffer.concat(chunks);
      const signature = 'sha256=' + crypto.createHmac('sha256', config.appSecret).update(body).digest('hex');
      if (!safeEqual(req.headers['x-hub-signature-256'], signature)) { console.log('webhook_signature_rejected'); res.writeHead(403).end(); return; }
      const payload = JSON.parse(body.toString('utf8'));
      if (!payload || payload.object !== 'whatsapp_business_account') { console.log('webhook_object_rejected'); res.writeHead(400).end(); return; }
      if (config.crmEndpoint || config.crmAllowedHost) {
        if (!config.crmEndpoint || !config.crmAllowedHost) { console.log('crm_config_incomplete'); res.writeHead(503).end(); return; }
        if (!await crmRelay(config, body, signature)) { console.log('crm_relay_rejected'); res.writeHead(503).end(); return; }
        console.log('crm_relay_accepted');
      }
      const ok = await relay(config, body);
      console.log(ok ? 'n8n_relay_accepted' : 'n8n_relay_rejected');
      res.writeHead(ok ? 200 : 503).end();
    } catch { console.log('webhook_processing_or_relay_error'); if (!res.headersSent) res.writeHead(503).end(); }
  };
}
async function defaultCrmRelay(config, body, signature) {
  const endpoint = new URL(config.crmEndpoint);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.hostname !== config.crmAllowedHost || (endpoint.port && endpoint.port !== '443') || endpoint.pathname !== '/api/webhooks/meta') { console.log('crm_endpoint_invalid'); return false; }
  const response = await fetch(endpoint, {method:'POST', headers:{'x-hub-signature-256':signature,'Content-Type':'application/json'}, body, redirect:'error', signal:AbortSignal.timeout(10000)});
  console.log('crm_http_status', response.status);
  return response.ok;
}
async function defaultRelay(config, body) {
  const endpoint = new URL(config.endpoint);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.hostname !== config.allowedHost || (endpoint.port && endpoint.port !== '443')) { console.log('n8n_endpoint_invalid'); return false; }
  const response = await fetch(endpoint, {method:'POST', headers:{'Authorization':`Bearer ${config.token}`,'Content-Type':'application/json'}, body, redirect:'error', signal:AbortSignal.timeout(10000)});
  console.log('n8n_http_status', response.status);
  return response.ok;
}
if (require.main === module) {
  const config = {verifyToken:process.env.VERIFY_TOKEN,appSecret:process.env.META_APP_SECRET,endpoint:process.env.N8N_WEBHOOK_URL,token:process.env.N8N_BEARER_TOKEN,allowedHost:process.env.N8N_ALLOWED_HOST,crmEndpoint:process.env.CRM_WEBHOOK_URL,crmAllowedHost:process.env.CRM_ALLOWED_HOST};
  http.createServer(makeHandler(config)).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('callback_server_started'));
}
module.exports = {makeHandler};
