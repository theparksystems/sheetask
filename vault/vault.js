#!/usr/bin/env node
// PARKS Vault 1.02: chat with your own files, local only. Node stdlib, no dependencies.
// Launch: node vault.js  (opens http://127.0.0.1:8769)
// Ollama optional: OLLAMA_HOST default http://127.0.0.1:11434
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = process.env.VAULT_PORT === undefined ? 8769 : Number(process.env.VAULT_PORT);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) { console.error('VAULT_PORT must be a number from 1 to 65535.'); process.exit(1); }
function ollamaBase(raw) {
  let v = String(raw || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(v)) v = 'http://' + v;
  return v;
}
const OLLAMA = ollamaBase(process.env.OLLAMA_HOST);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'vault.json');

function load() {
  let raw;
  try { raw = fs.readFileSync(DATA_FILE, 'utf8'); }
  catch { return { docs: [] }; }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.docs)) throw new Error('docs missing');
    parsed.docs = parsed.docs.filter(d => d && Array.isArray(d.chunks));
    return parsed;
  } catch {
    const aside = DATA_FILE + '.broken-' + Date.now();
    try { fs.renameSync(DATA_FILE, aside); console.error('vault.json was unreadable, moved aside to ' + aside + ' and started empty.'); } catch {}
    return { docs: [] };
  }
}
function save(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}
let db = load();

const STOP = new Set('the a an and or of to in is are was were for on with as by at from this that it be has have had not but what when where who how why can you your i me my we our they them their'.split(' '));
function words(s) {
  return (String(s).toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}_-]*/gu) || []).filter(w => !STOP.has(w));
}
function chunkText(text, size = 900) {
  const paras = String(text).split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  const chunks = [];
  let cur = '';
  for (const p of paras.length ? paras : [String(text)]) {
    if ((cur + '\n\n' + p).length > size && cur) { chunks.push(cur); cur = p; }
    else cur = cur ? cur + '\n\n' + p : p;
    while (cur.length > size * 1.6) { chunks.push(cur.slice(0, size)); cur = cur.slice(size); }
  }
  if (cur) chunks.push(cur);
  return chunks;
}
function search(query, limit = 6) {
  query = String(query || '');
  const q = words(query);
  const qset = new Set(q);
  const scored = [];
  for (const doc of db.docs) {
    doc.chunks.forEach((chunk, i) => {
      const cw = words(chunk);
      if (!cw.length) return;
      const freq = {};
      for (const w of cw) freq[w] = (freq[w] || 0) + 1;
      let score = 0;
      for (const w of qset) if (freq[w]) score += 1 + Math.log(1 + freq[w]);
      const phrase = query.trim().toLowerCase();
      if (phrase.length > 8 && chunk.toLowerCase().includes(phrase)) score += 5;
      if (score > 0) scored.push({ doc: doc.name, chunk: i + 1, score: Math.round(score * 100) / 100, text: chunk });
    });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
async function ollama(pathname, body) {
  const res = await fetch(OLLAMA + pathname, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(120000)
  });
  if (!res.ok) throw new Error('Ollama ' + res.status);
  return res.json();
}

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>PARKS Vault</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{font-family:Helvetica,Arial,sans-serif;background:#f4f1ea;color:#111;margin:0}
header{background:#111;color:#f4f1ea;padding:28px 32px}header h1{margin:0;font-size:44px;letter-spacing:-1px}
header p{margin:6px 0 0;color:#ccc}.red{color:#e23}
main{display:grid;grid-template-columns:380px 1fr;gap:0;min-height:calc(100vh - 130px)}
section{padding:24px 32px}section.left{border-right:3px solid #111;background:#fff}
h2{font-size:15px;text-transform:uppercase;letter-spacing:2px}
input,textarea,select{width:100%;box-sizing:border-box;padding:10px;border:2px solid #111;font:inherit;margin:6px 0}
textarea{min-height:140px}button{background:#111;color:#fff;border:0;padding:12px 20px;font:inherit;font-weight:bold;cursor:pointer}
button.red-btn{background:#d92323}.doc{border-top:1px solid #999;padding:8px 0;display:flex;justify-content:space-between}
.doc button{padding:2px 10px;background:#fff;color:#111;border:1px solid #111}
#answer{white-space:pre-wrap;background:#fff;border:3px solid #111;padding:20px;min-height:160px;line-height:1.5}
.src{border-left:6px solid #d92323;background:#fff;padding:10px 14px;margin:10px 0;white-space:pre-wrap;font-size:14px}
.muted{color:#666;font-size:14px}@media(max-width:800px){main{grid-template-columns:1fr}section.left{border-right:0;border-bottom:3px solid #111}}
</style></head><body>
<header><h1>PARKS <span class="red">VAULT</span></h1><p>Chat with your own files. Local only. Nothing leaves this machine.</p></header>
<main>
<section class="left"><h2>Add a document</h2>
<input id="name" placeholder="Document name">
<input id="file" type="file" accept=".txt,.md,.csv,.json,.log,.html">
<textarea id="text" placeholder="Or paste text here"></textarea>
<button onclick="addDoc()">Add to vault</button>
<h2 style="margin-top:28px">In the vault</h2><div id="docs"></div>
<p class="muted">Stored in data/vault.json next to vault.js. Delete that file to wipe the vault.</p></section>
<section><h2>Ask</h2>
<select id="model"><option value="">No model (extractive answers only)</option></select>
<input id="q" placeholder="What do my documents say about..." onkeydown="if(event.key==='Enter')ask()">
<button class="red-btn" onclick="ask()">Ask the vault</button>
<h2 style="margin-top:24px">Answer</h2><div id="answer">Add a document, then ask a question.</div>
<h2>Sources</h2><div id="sources"></div></section>
</main><script>
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
async function refresh(){
  const d=await (await fetch('/api/docs')).json();
  document.getElementById('docs').innerHTML=d.docs.length?d.docs.map(x=>
    '<div class="doc"><span>'+esc(x.name)+' <span class="muted">('+x.chunks+' chunks)</span></span><button onclick="del(\\''+x.id+'\\')">x</button></div>').join('')
    :'<p class="muted">Empty. Add your first document.</p>';
  try{const m=await (await fetch('/api/models')).json();
    const sel=document.getElementById('model');
    const cur=sel.value;
    sel.length=1;
    m.models.forEach(n=>{const o=document.createElement('option');o.value=n;o.textContent=n;sel.appendChild(o);});
    sel.value=m.models.includes(cur)?cur:(m.models[0]||'');
  }catch(e){}
}
async function addDoc(){
  const f=document.getElementById('file').files[0];
  let text=document.getElementById('text').value;
  let name=document.getElementById('name').value.trim();
  if(f){text=await f.text(); if(!name)name=f.name;}
  if(!text.trim()){alert('Add a file or paste text first.');return;}
  if(!name)name='Untitled';
  await fetch('/api/docs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,text})});
  document.getElementById('text').value='';document.getElementById('name').value='';document.getElementById('file').value='';
  refresh();
}
async function del(id){await fetch('/api/docs/'+id,{method:'DELETE'});refresh();}
async function ask(){
  const q=document.getElementById('q').value.trim(); if(!q)return;
  const model=document.getElementById('model').value;
  document.getElementById('answer').textContent='Searching the vault...';
  const r=await (await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,model})})).json();
  document.getElementById('answer').textContent=r.answer;
  document.getElementById('sources').innerHTML=r.sources.map(s=>'<div class="src"><b>'+esc(s.doc)+'</b> chunk '+s.chunk+'<br>'+esc(s.text)+'</div>').join('')||'<p class="muted">No matching passages.</p>';
}
refresh();
</script></body></html>`;

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '', settled = false;
    req.on('data', c => {
      data += c;
      if (data.length > 20e6 && !settled) { settled = true; const e = new Error('document too large (20 MB limit)'); e.status = 413; reject(e); req.destroy(); }
    });
    req.on('end', () => {
      if (settled) return;
      try { const v = JSON.parse(data || '{}'); resolve(v && typeof v === 'object' ? v : {}); }
      catch { const e = new Error('request body was not valid JSON'); e.status = 400; reject(e); }
    });
    req.on('error', () => { if (!settled) { settled = true; const e = new Error('request failed'); e.status = 400; reject(e); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const origin = req.headers.origin;
  if (origin && req.method !== 'GET') {
    let ok = false;
    try { ok = new URL(origin).host === req.headers.host; } catch {}
    if (!ok) return send(res, 403, { error: 'cross site requests are not accepted' });
  }
  try {
    if (url.pathname === '/') return send(res, 200, PAGE, 'text/html');
    if (url.pathname === '/api/docs' && req.method === 'GET')
      return send(res, 200, { docs: db.docs.map(d => ({ id: d.id, name: d.name, chunks: d.chunks.length })) });
    if (url.pathname === '/api/docs' && req.method === 'POST') {
      const { name, text } = await readBody(req);
      if (typeof text !== 'string' || !text.trim()) return send(res, 400, { error: 'text required' });
      const doc = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: typeof name === 'string' && name ? name : 'Untitled', chunks: chunkText(text) };
      db.docs.push(doc); save(db);
      return send(res, 200, { ok: true, id: doc.id, chunks: doc.chunks.length });
    }
    if (url.pathname.startsWith('/api/docs/') && req.method === 'DELETE') {
      db.docs = db.docs.filter(d => d.id !== url.pathname.split('/').pop()); save(db);
      return send(res, 200, { ok: true });
    }
    if (url.pathname === '/api/models') {
      try {
        const tags = await ollama('/api/tags');
        return send(res, 200, { models: (tags.models || []).map(m => m.name) });
      } catch { return send(res, 200, { models: [] }); }
    }
    if (url.pathname === '/api/search' && req.method === 'POST') {
      const { question } = await readBody(req);
      return send(res, 200, { sources: search(question || '') });
    }
    if (url.pathname === '/api/ask' && req.method === 'POST') {
      const body = await readBody(req);
      const question = String(body.question || '').trim();
      const model = body.model ? String(body.model) : '';
      if (!question) return send(res, 200, { answer: 'Ask a question first.', sources: [] });
      const sources = search(question || '');
      if (!sources.length)
        return send(res, 200, { answer: 'Nothing in the vault matches that question. Add more documents or ask it another way.', sources });
      if (!model)
        return send(res, 200, { answer: 'Top matching passage from ' + sources[0].doc + ':\n\n' + sources[0].text + '\n\nPick an Ollama model above for a written answer across all sources.', sources });
      const context = sources.map((s, i) => '[' + (i + 1) + '] ' + s.doc + ' chunk ' + s.chunk + '\n' + s.text).join('\n\n');
      const prompt = 'Answer the question using only the passages below. Cite passages like [1]. If the passages do not answer it, say so plainly.\n\nPassages:\n' + context + '\n\nQuestion: ' + question;
      try {
        const out = await ollama('/api/generate', { model, prompt, stream: false, options: { num_ctx: 8192, temperature: 0.2 } });
        const answer = (out.response || '').trim();
        return send(res, 200, { answer: answer || ('The model returned nothing. Top matching passage from ' + sources[0].doc + ':\n\n' + sources[0].text), sources });
      } catch (e) {
        return send(res, 200, { answer: 'Ollama did not answer (' + e.message + '). Top matching passage from ' + sources[0].doc + ':\n\n' + sources[0].text, sources });
      }
    }
    send(res, 404, { error: 'not found' });
  } catch (e) { if (!res.headersSent) send(res, e.status || 500, { error: e.message }); }
});

server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? 'Port ' + PORT + ' is already in use. Set VAULT_PORT to a free port.' : 'Could not start: ' + e.message);
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => {
  console.log('PARKS Vault at http://127.0.0.1:' + PORT);
  if (!process.env.VAULT_NO_OPEN) {
    const cmd = process.platform === 'win32' ? 'start ""' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    exec(cmd + ' http://127.0.0.1:' + PORT);
  }
});
