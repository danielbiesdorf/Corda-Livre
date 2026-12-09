import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const portIndex = args.indexOf('--port');
const port = portIndex < 0 ? 3788 : Number(args[portIndex + 1]);
if (!Number.isInteger(port) || port < 1024 || port > 65535) { console.error('Porta inválida. Use --port entre 1024 e 65535.'); process.exit(1); }
const url = `http://localhost:${port}`;
const files = new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/index.html', ['index.html','text/html; charset=utf-8']],
  ['/Corda%20Livre.html', ['Corda Livre.html','text/html; charset=utf-8']]
]);
const server = http.createServer(async (req,res) => {
  const headers = {
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'Permissions-Policy':'microphone=(self), camera=()'
  };
  const host = req.headers.host;
  if (host !== `localhost:${port}` && host !== `127.0.0.1:${port}`) { res.writeHead(403,headers).end('Host não permitido.');return; }
  if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405,{...headers,Allow:'GET, HEAD'}).end();return; }
  let pathname;
  try { pathname = new URL(req.url,url).pathname; } catch { res.writeHead(400,headers).end();return; }
  const file = files.get(pathname);
  if (!file) { res.writeHead(404,{...headers,'Content-Type':'text/plain; charset=utf-8'}).end('Arquivo não encontrado.');return; }
  try {
    const body = await readFile(new URL(`../dist/${file[0]}`,import.meta.url));
    if (file[0].endsWith('.html')) {
      const script = body.toString('utf8').match(/<script id="corda-app">([\s\S]*?)<\/script>/)?.[1];
      if (!script) throw new Error('Aplicativo incompleto: execute npm run build.');
      const hash = createHash('sha256').update(script).digest('base64');
      headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace("script-src 'self'", `script-src 'self' 'sha256-${hash}'`);
    }
    res.writeHead(200,{...headers,'Content-Type':file[1],'Content-Length':body.length});
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(500,headers).end('Não foi possível ler o aplicativo.'); }
});
function openBrowser() {
  if(process.platform==='win32') spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true}).unref();
  else if(process.platform==='darwin') spawn('open',[url],{detached:true,stdio:'ignore'}).unref();
  else spawn('xdg-open',[url],{detached:true,stdio:'ignore'}).on('error',()=>{}).unref();
}
server.on('error',error=>{
  if(error.code==='EADDRINUSE')console.error(`A porta ${port} já está em uso. Feche a outra sessão do servidor ou use: npm start -- --port ${port+1}. O progresso do navegador é separado por endereço/porta.`);
  else console.error(`Não foi possível iniciar: ${error.message}`);
  process.exitCode=1;
});
server.listen(port,'127.0.0.1',()=>{
  console.log(`\n  CORDA LIVRE · prática para todos\n\n  Abra: ${url}\n  Sem conta. Sem internet. Sem assinatura.\n  Mantenha esta janela aberta. Ctrl+C encerra o servidor.\n`);
  if(!args.includes('--no-open'))openBrowser();
});
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>process.exit(0)));
export { server, port, url };
