import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

test('Windows launcher explains an unextracted ZIP before invoking a missing Node module',{skip:process.platform!=='win32'},async()=>{
  const folder=await mkdtemp(join(tmpdir(),'corda livre zip test-'));
  try {
    await copyFile(new URL('../INICIAR.cmd',import.meta.url),join(folder,'INICIAR.cmd'));
    const result=spawnSync(process.env.ComSpec||'cmd.exe',['/d','/c',join(folder,'INICIAR.cmd')],{cwd:folder,encoding:'utf8',input:'\r\n',timeout:5000,windowsHide:true,env:{...process.env,NoDefaultCurrentDirectoryInExePath:'1'}});
    assert.ifError(result.error);assert.equal(result.status,1);
    assert.match(result.stdout,/Extrair Tudo/);assert.doesNotMatch(result.stdout+result.stderr,/MODULE_NOT_FOUND|Cannot find module/);
  } finally {
    if(!resolve(folder).startsWith(resolve(tmpdir())+sep))throw new Error('Unexpected temporary cleanup path');
    await rm(folder,{recursive:true,force:true});
  }
});
