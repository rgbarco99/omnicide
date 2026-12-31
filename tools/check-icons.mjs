import fs from 'node:fs';
const o = JSON.parse(fs.readFileSync('node_modules/@iconify-json/game-icons/icons.json')); const names = new Set([...Object.keys(o.icons), ...Object.keys(o.aliases || {})]);
const used = new Set(); for (const f of process.argv.slice(2)) { const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(/\bup\('([a-z0-9-]+)'/g)) used.add(m[1]); for (const m of s.matchAll(/\bspec\("?'[^']+', '([a-z0-9-]+)'/g)) used.add(m[1]); for (const m of s.matchAll(/sIcon: ?'([a-z0-9-]+)'/g)) used.add(m[1]); for (const m of s.matchAll(/\bicon\('([a-z0-9-]+)'/g)) used.add(m[1]); }
const miss = [...used].filter(n => !names.has(n)); console.log('used', used.size, 'missing', miss.length);
for (const m of miss) { const k = m.split('-').filter(w => w.length > 2); console.log(m, '=>', [...names].filter(n => k.some(w => n.includes(w))).slice(0, 14).join(' ')); }
