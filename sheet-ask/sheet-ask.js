// PARKS Sheet Ask 1.03
// Ask exact questions of a CSV on your own machine.
// The algorithm does the math. No model touches the numbers.
// Nothing is uploaded.
//
// Run:  node sheet-ask.js            then open http://localhost:4317
// Test: node sheet-ask.js --test
const http = require("http");

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  const s = String(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const clean = rows.filter(r => r.some(v => String(v).trim() !== ""));
  if (!clean.length) return { headers: [], records: [] };
  const used = new Set();
  const headers = clean[0].map((h, i) => {
    let name = String(h).trim() || ("column_" + (i + 1));
    if (used.has(name)) {
      let n = 2;
      while (used.has(name + " (" + n + ")")) n++;
      name = name + " (" + n + ")";
    }
    used.add(name);
    return name;
  });
  const records = clean.slice(1).map(r => {
    const o = {};
    headers.forEach((h, i) => { o[h] = r[i] === undefined ? "" : String(r[i]).trim(); });
    return o;
  });
  return { headers, records };
}

function toNumber(v) {
  if (v === null || v === undefined) return null;
  let t = String(v).trim();
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1).trim(); }
  t = t.replace(/^-\$/, "-").replace(/^\$/, "").replace(/,/g, "").replace(/%$/, "").trim();
  if (neg && t !== "" && !t.startsWith("-")) t = "-" + t;
  if (t === "" || t === "-") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function stats(values) {
  const nums = values.map(toNumber).filter(n => n !== null).sort((a, b) => a - b);
  if (!nums.length) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  const mid = Math.floor(nums.length / 2);
  const median = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  return { count: nums.length, sum, mean: sum / nums.length, median, min: nums[0], max: nums[nums.length - 1] };
}

function topValues(values, limit) {
  const counts = new Map();
  for (const v of values) {
    const k = String(v).trim();
    if (k === "") continue;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit || 10)
    .map(([value, count]) => ({ value, count }));
}

function groupStats(records, groupCol, valueCol) {
  const groups = new Map();
  for (const r of records) {
    const k = String(r[groupCol] ?? "").trim() || "(blank)";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r[valueCol]);
  }
  return [...groups.entries()].map(([group, vals]) => ({ group, rows: vals.length, stats: stats(vals) }))
    .sort((a, b) => {
      if (!a.stats && !b.stats) return 0;
      if (!a.stats) return 1;
      if (!b.stats) return -1;
      return b.stats.sum - a.stats.sum;
    });
}

function analyze(csvText, valueCol, groupCol) {
  const { headers, records } = parseCSV(csvText);
  if (!headers.length) throw new Error("No CSV rows found. Paste a CSV with a header row.");
  const value = headers.includes(valueCol) ? valueCol : headers.find(h => stats(records.map(r => r[h]))) || headers[0];
  const group = headers.includes(groupCol) && groupCol !== value ? groupCol : null;
  return {
    headers, rowCount: records.length, valueColumn: value, groupColumn: group,
    overall: stats(records.map(r => r[value])),
    top: topValues(records.map(r => r[value])),
    groups: group ? groupStats(records, group, value) : []
  };
}

function fmt(n) {
  if (n === null || n === undefined) return "n/a";
  return Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

const PAGE = `<!doctype html><meta charset="utf-8"><title>PARKS Sheet Ask</title>
<style>body{font-family:Georgia,serif;background:#f4efe4;color:#171512;margin:0;padding:32px}main{max-width:880px;margin:auto}
h1{font-size:44px;margin:0 0 4px}.sub{color:#5a5344;margin-bottom:20px}textarea{width:100%;height:180px;box-sizing:border-box;padding:12px;font-family:monospace}
button{background:#171512;color:#f4efe4;border:0;padding:12px 20px;font-size:16px;cursor:pointer;margin:12px 8px 12px 0}
select,input{padding:10px;font-size:15px}table{border-collapse:collapse;background:#fffdf7;margin:14px 0}td,th{border:1px solid #d8cfba;padding:8px 12px;text-align:left}
.card{background:#fffdf7;border:1px solid #d8cfba;padding:18px;margin:16px 0}.note{color:#5a5344;font-size:14px}</style>
<main><h1>PARKS Sheet Ask</h1><p class="sub">Exact answers from your CSV. The algorithm does the math. Nothing leaves this machine.</p>
<textarea id="csv" placeholder="Paste CSV here, header row first"></textarea><br>
<label>Number column <select id="value"></select></label>
<label>Group by <select id="group"></select></label>
<button id="go">Ask</button><div id="out"></div>
<p class="note">No model touches the numbers. Count, sum, mean, median, min, and max are computed exactly, the same way every time.</p></main>
<script>
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
async function analyze(){const r=await fetch("/api/analyze",{method:"POST",headers:{"content-type":"application/json"},
body:JSON.stringify({csv:$("csv").value,value:$("value").value,group:$("group").value})});
const d=await r.json();if(!r.ok){$("out").textContent=d.error;return}
for(const [id,allowNone] of [["value",false],["group",true]]){const cur=$(id).value;$(id).innerHTML=(allowNone?'<option value="">(none)</option>':"")+
d.headers.map(h=>'<option>'+esc(h)+'</option>').join("");$(id).value=d.headers.includes(cur)?cur:(id==="value"?d.valueColumn:"")}
const f=n=>n==null?"n/a":Number(n).toLocaleString(undefined,{maximumFractionDigits:2});
let h='<div class="card"><b>'+d.rowCount+' rows</b> &middot; column: '+esc(d.valueColumn);
if(d.overall)h+='<table><tr><th>Count</th><th>Sum</th><th>Mean</th><th>Median</th><th>Min</th><th>Max</th></tr><tr><td>'+d.overall.count+'</td><td>'+f(d.overall.sum)+'</td><td>'+f(d.overall.mean)+'</td><td>'+f(d.overall.median)+'</td><td>'+f(d.overall.min)+'</td><td>'+f(d.overall.max)+'</td></tr></table>';
else h+='<p>No numbers in that column. Top values:</p><table>'+d.top.map(t=>'<tr><td>'+esc(t.value)+'</td><td>'+t.count+'</td></tr>').join("")+'</table>';
if(d.groups.length)h+='<h3>By '+esc(d.groupColumn)+'</h3><table><tr><th>Group</th><th>Rows</th><th>Sum</th><th>Mean</th></tr>'+
d.groups.map(g=>'<tr><td>'+esc(g.group)+'</td><td>'+g.rows+'</td><td>'+f(g.stats&&g.stats.sum)+'</td><td>'+f(g.stats&&g.stats.mean)+'</td></tr>').join("")+'</table>';
$("out").innerHTML=h+'</div>'}
$("go").onclick=analyze;$("csv").onchange=analyze;
</script>`;

function serve(port) {
  const server = http.createServer((req, res) => {
    const origin = req.headers.origin;
    if (origin) {
      let ok = false;
      try { ok = new URL(origin).host === req.headers.host; } catch {}
      if (!ok) { res.writeHead(403, { "content-type": "application/json" }); res.end(JSON.stringify({ error: "cross site requests are not accepted" })); return; }
    }
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(PAGE); return;
    }
    if (req.method === "POST" && req.url === "/api/analyze") {
      let body = "", tooBig = false;
      req.on("data", c => { body += c; if (body.length > 5e6 && !tooBig) { tooBig = true; res.writeHead(413, { "content-type": "application/json" }); res.end(JSON.stringify({ error: "CSV too large (5 MB limit)" })); req.destroy(); } });
      req.on("end", () => {
        if (tooBig) return;
        try {
          const d = JSON.parse(body || "{}");
          if (!d || typeof d !== "object" || typeof d.csv !== "string") throw new Error("Paste a CSV with a header row.");
          const result = analyze(d.csv, d.value, d.group);
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify(result));
        } catch (e) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: String(e.message || e) }));
        }
      });
      return;
    }
    res.writeHead(404); res.end("not found");
  });
  server.on("error", e => {
    console.error(e.code === "EADDRINUSE" ? "Port " + port + " is already in use. Set PORT to a free port." : "Could not start: " + e.message);
    process.exit(1);
  });
  server.listen(port, "127.0.0.1", () => console.log("PARKS Sheet Ask: http://localhost:" + port));
  return server;
}

function test() {
  const assert = require("assert");
  const csv = 'city,price,note\nBronx,"$1,200","a, b"\nQueens,800,plain\nBronx,400,"say ""hi"""\nQueens,,blank\n';
  const a = analyze(csv, "price", "city");
  assert.strictEqual(a.rowCount, 4);
  assert.strictEqual(a.overall.count, 3);
  assert.strictEqual(a.overall.sum, 2400);
  assert.strictEqual(a.overall.mean, 800);
  assert.strictEqual(a.overall.median, 800);
  assert.strictEqual(a.groups[0].group, "Bronx");
  assert.strictEqual(a.groups[0].stats.sum, 1600);
  const t = analyze("name,tag\nx,red\ny,red\nz,blue\n", "tag", null);
  assert.strictEqual(t.overall, null);
  assert.deepStrictEqual(t.top[0], { value: "red", count: 2 });
  assert.throws(() => analyze("", null, null), /No CSV/);
  const dup = analyze("a,a\n1,2\n3,4", "a (2)", null);
  assert.deepStrictEqual(dup.headers, ["a", "a (2)"]);
  assert.strictEqual(dup.overall.sum, 6);
  const acct = analyze('x,amt\na,"(1,200)"\nb,-$300\nc,$-50', "amt", null);
  assert.strictEqual(acct.overall.count, 3);
  assert.strictEqual(acct.overall.sum, -1550);
  const gs = analyze("g,v\nneg,-10\nblank,foo", "v", "g");
  assert.strictEqual(gs.groups[0].group, "neg");
  assert.strictEqual(gs.groups[1].stats, null);
  const col = analyze("a,a,a (2)\n1,2,3\n4,5,6", "a (2)", null);
  assert.deepStrictEqual(col.headers, ["a", "a (2)", "a (2) (2)"]);
  assert.strictEqual(col.overall.sum, 7);
  assert.deepStrictEqual(Object.values(parseCSV("a,a,a (2)\n1,2,3").records[0]), ["1", "2", "3"]);
  console.log("sheet-ask tests: 19 passed");
}

if (require.main === module) {
  if (process.argv.includes("--test")) test();
  else {
    const port = process.env.PORT === undefined ? 4317 : Number(process.env.PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) { console.error("PORT must be a number from 1 to 65535."); process.exit(1); }
    serve(port);
  }
}
module.exports = { parseCSV, stats, topValues, groupStats, analyze, fmt };
