import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { ACTIVITIES } from '../src/repertoire.mjs';

// Owned modules use named exports and known relative imports; assets remain local.
// Emit a classic inline script, so a file:// opening never depends on module CORS.
const read = async path => (await readFile(new URL(path, import.meta.url), 'utf8')).replace(/\r\n?/g, '\n');
const [template, css, music, app, icon, repertoire, repertoireCss, importedRepertoire, calibration, practice] = await Promise.all([
  read('../src/index.html'), read('../src/style.css'), read('../src/music.mjs'), read('../src/app.mjs'), read('../src/icon.svg'), read('../src/repertoire.mjs'), read('../src/repertoire.css'), read('../src/imported-repertoire.mjs'), read('../src/calibration.mjs'), read('../src/practice.mjs')
]);
const [scoreReader,scoreAdapter,personalLibrary,personalCss]=await Promise.all([read('../src/score-reader.mjs'),read('../src/score-adapter.mjs'),read('../src/personal-library.mjs'),read('../src/personal-import.css')]);
if (!app.startsWith("import {") || !app.includes("from './music.mjs';")) throw new Error('Importação de entrada desconhecida. Atualize o empacotador.');
const stripImports = code => code.replace(/^import[^\n]+from '\.\/(?:music|repertoire|imported-repertoire|calibration|practice|score-reader|score-adapter|personal-library)\.mjs';\r?\n/gm, '');
const personalCode=[scoreReader,scoreAdapter,personalLibrary].map(code=>stripImports(code).replace(/^export (?=(?:const|async function|function|class)\b)/gm,'')).join('\n');
const practiceCode = practice.replace(/^export (?=(?:const|function|class)\b)/gm, '');
const calibrationCode = calibration.replace(/^export (?=(?:const|function|class)\b)/gm, '');
const importedCode = importedRepertoire.replace(/^export (?=(?:const|function|class)\b)/gm, '');
const repertoireCode = stripImports(repertoire).replace(/^export (?=(?:const|function|class)\b)/gm, '');
const musicCode = music.replace(/^export (?=(?:const|function|class)\b)/gm, '');
const manifest = JSON.parse(await read('../assets/steel-guitar/manifest.json'));
for (const activity of ACTIVITIES) for (const note of activity.notes) {
  if (!manifest.samples.some(sample => sample.string===note.string && sample.fret===note.fret && sample.midi===note.midi)) throw new Error('Gravação ausente em '+activity.id+': corda '+(note.string+1)+', casa '+note.fret);
}
const samples = await Promise.all(manifest.samples.map(async sample => {
  if (!/^[A-Za-z0-9_]+\.ogg$/.test(sample.file)) throw new Error('Nome de amostra inválido.');
  const bytes = await readFile(new URL('../assets/steel-guitar/' + sample.file, import.meta.url));
  if (createHash('sha256').update(bytes).digest('hex') !== sample.sha256) throw new Error('Amostra alterada: ' + sample.file);
  return { string: sample.string, fret: sample.fret, midi: sample.midi, data: bytes.toString('base64') };
}));
const marker = 'const STEEL_SAMPLES = []; // Build embeds the verified local sample bank here.';
if (!app.includes(marker)) throw new Error('Marcador do banco de violão ausente.');
const embeddedApp = app.replace(marker, () => 'const STEEL_SAMPLES = ' + JSON.stringify(samples) + ';');
const sampleLicense = await read('../assets/steel-guitar/LICENSE-CC0.txt');
const appCode = stripImports(embeddedApp);
if (/^\s*(?:import|export)\s/m.test(musicCode + practiceCode + calibrationCode + importedCode + repertoireCode + personalCode + appCode)) throw new Error('O HTML não pode depender de módulos externos.');
const bundle = `(() => {\n'use strict';\ntry {\n${musicCode}\n${practiceCode}\n${calibrationCode}\n${importedCode}\n${repertoireCode}\n${personalCode}\n${appCode}\ndocument.documentElement.dataset.appReady = 'true';\ndocument.getElementById('boot-status').hidden = true;\ndocument.getElementById('file-mode').hidden = location.protocol !== 'file:';\n} catch (error) {\nconst notice = document.getElementById('boot-status');\nnotice.hidden = false;\nnotice.textContent = 'O aplicativo não conseguiu iniciar: ' + error.message + '. Abra INICIAR.cmd na pasta extraída do projeto.';\nconsole.error('Corda Livre: falha na inicialização', error);\n}\n})();`;
new Script(bundle, { filename: 'corda-livre-inline.js' });
const html = template
  .replace('<link rel="icon" href="./icon.svg" type="image/svg+xml">', `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon.trim())}" type="image/svg+xml">`)
  .replace('<link rel="stylesheet" href="./style.css">', `<style>\n${css}\n${repertoireCss}\n${personalCss}\n</style>`)
  .replace('</body>', () => '<!-- Meta Steel Guitar, Meta Open Sound, CC0 1.0.\n' + sampleLicense.replaceAll('--', '—') + '\n-->\n</body>')
  .replace('<script type="module" src="./app.mjs"></script>', () => `<script id="corda-app">\n${bundle.replace(/<\/script/gi, '<\\/script')}\n</script>`);
if (html === template || /<script[^>]+\bsrc\s*=|<link[^>]+href="\.\//i.test(html)) throw new Error('O HTML ainda depende de arquivos externos.');
await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
await Promise.all([
  writeFile(new URL('../dist/index.html', import.meta.url), html, 'utf8'),
  writeFile(new URL('../dist/Corda Livre.html', import.meta.url), html, 'utf8')
]);
console.log('HTMLs completos gerados em dist/: index.html e Corda Livre.html');
