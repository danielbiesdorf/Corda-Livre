import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';

test('local server delivers standalone HTML and rejects source files, writes and foreign hosts',async()=>{
  const probe=http.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');
  const port=probe.address().port;await new Promise(r=>probe.close(r));
  const child=spawn(process.execPath,['scripts/server.mjs','--no-open','--port',String(port)],{cwd:new URL('..',import.meta.url),stdio:['ignore','pipe','pipe']});
  try{
    await Promise.race([once(child.stdout,'data'),new Promise((_,reject)=>setTimeout(()=>reject(new Error('server startup timeout')),5000).unref())]);
    const base=`http://127.0.0.1:${port}`;
    const index=await fetch(base);assert.equal(index.status,200);const html=await index.text();assert.match(html,/Corda Livre/);
    const inline=html.match(/<script id="corda-app">([\s\S]*?)<\/script>/)?.[1];assert.ok(inline);
    const hash=createHash('sha256').update(inline).digest('base64');
    assert.ok(index.headers.get('content-security-policy').includes(`'sha256-${hash}'`),'CSP must authorize the exact embedded app');
    assert.equal((await fetch(`${base}/Corda%20Livre.html`)).status,200);
    for(const file of ['app.mjs','music.mjs','src/app.mjs','scripts/server.mjs','LICENSE']){
      const res=await fetch(`${base}/${file}`);assert.equal(res.status,404);
    }
    assert.equal((await fetch(`${base}/README.md`)).status,404);
    assert.equal((await fetch(`${base}/%2e%2e/package.json`)).status,404);
    assert.equal((await fetch(base,{method:'POST'})).status,405);
    const status=await new Promise((resolve,reject)=>{http.get(base,{headers:{host:'attacker.example'}},res=>{res.resume();resolve(res.statusCode);}).on('error',reject);});
    assert.equal(status,403);
    assert.equal((await fetch(base,{method:'HEAD'})).status,200);
    assert.match(index.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  } finally {child.kill();await once(child,'exit');}
});
