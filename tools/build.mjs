// Joins the source files into index.html, one readable page that GitHub Pages serves as it is. Nothing is minified.
// With --test it also writes a copy with a window.T hook for automated checks.
import fs from 'node:fs'; import { execSync } from 'node:child_process';
execSync('node tools/gen-iconos.mjs', { stdio: 'inherit' });
const f = s => fs.readFileSync(`src/${s}`, 'utf8'); let h = f('index.html');
const js = ['datos', 'iconos', 'amenazas', 'ampliacion', 'eventos', 'sucesos', 'finales', 'motor', 'tactica', 'arte', 'mapa', 'sonido', 'ui'].map(n => `// ================= ${n}.js =================\n${f(n + '.js')}`).join('\n');
h = h.replace('/*CSS*/', () => '\n' + f('estilo.css')).replace('/*JS*/', () => `{\n'use strict';\n${js}\n}`);
fs.writeFileSync('index.html', h); console.log('index.html', Math.round(h.length / 1024), 'KB');
if (process.argv.includes('--test')) { const i = h.lastIndexOf('requestAnimationFrame(loop);'); fs.writeFileSync('test.html', h.slice(0, i) + 'window.T = { get g() { return oGame; }, WorldMap, showPending, updHud, openSheet, closeSheet, openCard, closeModal, flushFx, flushNews, enterGame, Game, setTheme, openSetup, showEnd, startPick, openArchive, COUNTRY_INDEX, THREAT_IDS, noteSyn, setSpeed, oMeta, layout, DIFFS, THREATS, ENDINGS, saveRun, goHome, get saved() { return oSaved; }, get paused() { return paused(); }, get sheet() { return oSheet; }, get mode() { return sMode; } };\n' + h.slice(i)); }
