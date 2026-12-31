// Is the arrival estimate honest? Compares it with the day each country was really reached. Usage: node tools/eta.mjs
import { play } from './sim.mjs'; const aR = [], mT = {}; let nMs = 0, nCall = 0;
for (const t of ['virus', 'bacteria', 'hongo', 'zombies', 'ia', 'nanobots', 'alien', 'idea']) for (const d of ['epidemia', 'catastrofe']) for (let i = 0; i < 3; i++) {
  const aP = []; play(t, d, 300 + i, ['sigilo', 'rapido', 'control'][i], g => { if (g.iDay % 25 === 5 && g.iAimC >= 0 && !g.aC[g.iAimC].was) { const n0 = performance.now(), a = g.reach(); nMs += performance.now() - n0; nCall++; aP.push({ d: g.iDay, c: g.iAimC, n: a[g.iAimC] }); } aP.forEach(q => { if (!q.r && g.aC[q.c].was) q.r = g.iDay - q.d; }); });
  aP.forEach(q => { const r = q.r ? Math.max(1, q.r) : 999; aR.push([q.n, r]); (mT[t] ||= []).push([q.n, r]); });
}
const med = a => a.sort((x, y) => x - y)[a.length >> 1]; for (const [a, b] of [[0, 20], [20, 40], [40, 80], [80, 150], [150, 400]]) { const z = aR.filter(q => q[0] >= a && q[0] < b); if (z.length) console.log(`predicted ${a}-${b} days: n ${z.length}, median predicted ${med(z.map(q => q[0])).toFixed(0)}, median real ${med(z.map(q => q[1]))}, reached ${Math.round(z.filter(q => q[1] < 999).length / z.length * 100)}%`); }
for (const t in mT) { const z = mT[t].filter(q => q[0] < 200); console.log(t, z.length, 'median real/predicted', med(z.map(q => q[1] / q[0])).toFixed(2)); } console.log('ms per call', (nMs / nCall).toFixed(2));
