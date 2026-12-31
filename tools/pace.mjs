// Where a game goes passive: seconds between decisions, and how long it lasts once the result is no longer in doubt.
import { load } from './engine.mjs'; import { play } from './sim.mjs'; const E = load(), N = +(process.argv[3] || 5), med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], q9 = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length * .9)];
for (const d of (process.argv[2] || 'epidemia,catastrofe,apocalipsis').split(',')) {
  const nS = E.DIFFS[d].secDay, aSnap = [], aGame = [], aGap = [[], [], []];
  for (const t of E.THREAT_IDS) for (const b of ['sigilo', 'rapido', 'caos', 'control']) for (let i = 0; i < N; i++) {
    let sLast = '', iLast = 0; const aS = [], aG = []; const { g } = play(t, d, 500 + i * 41, b, g => { const s = [g.aOwned.length, Object.keys(g.mLvl).length, Object.values(g.mUse).reduce((n, k) => n + k, 0), g.aCards.length, Object.values(g.mSeen).reduce((n, k) => n + k, 0), g.oStats.muts, g.oGoal?.s || '', g.iPlans || 0, g.iAimC, g.nVetoes, g.nSieges, g.aBast ? 1 : 0, g.bLast].join(); if (s !== sLast) { aG.push([iLast, g.iDay - iLast]); iLast = g.iDay; sLast = s; } if (g.iDay % 15 === 0) aS.push([g.iDay, g.nDom / g.nTarget, g.nCure + g.nDeploy, g.nCureDay ? Math.min(2, (1 - Math.min(1, g.nCure)) / g.nCureDay / 300) : 2, g.nInf]); });
    aS.forEach(q => aSnap.push([...q, g.bWon ? 1 : 0, aGame.length])); aGame.push({ day: g.iDay, w: g.bWon, aS, t }); aG.forEach(([a, n]) => aGap[Math.min(2, Math.floor(a / g.iDay * 3))].push(n * nS));
  }
  // Nearest neighbours among other games: probability of winning from that situation.
  const fnP = (q, iG) => { const a = []; for (const z of aSnap) if (z[6] !== iG) a.push([(q[1] - z[1]) ** 2 * 6 + (q[2] - z[2]) ** 2 * 6 + (q[3] - z[3]) ** 2 + (q[4] - z[4]) ** 2 * 3, z[5]]); a.sort((x, y) => x[0] - y[0]); return a.slice(0, 40).reduce((n, z) => n + z[1], 0) / 40; };
  const aTail = { w: [], l: [] }; aGame.forEach((o, iG) => { let iSet = o.day; for (let k = o.aS.length - 1; k >= 0; k--) { const p = fnP(o.aS[k], iG); if (o.w ? p < .95 : p > .05) break; iSet = o.aS[k][0]; } aTail[o.w ? 'w' : 'l'].push((o.day - iSet) / o.day); });
  console.log(d.padEnd(12), 'minutes', (med(aGame.map(o => o.day)) * nS / 60).toFixed(0), '| seconds between decisions, median/p90 by third:', aGap.map(a => `${med(a).toFixed(0)}/${q9(a).toFixed(0)}`).join('  '), '| already decided: won', Math.round(med(aTail.w) * 100) + '%', 'lost', Math.round(med(aTail.l) * 100) + '% of the game');
}
