// Balance bots. They play whole games without interface.
//   random   buys, chooses and acts at random
//   sigilo   quiet spread first, damage late        rapido  raw spread from day one
//   caos     collapse of governments                control delays the response and hits laboratories
import { load } from './engine.mjs';
const E = load(); const { Game, THREATS, THREAT_IDS, DIFFS, CONDITIONS, PERKS, COUNTRIES, EVENTS } = E;
export const args = Object.fromEntries(process.argv.slice(2).filter(s => s.includes('=')).map(s => s.split('=')));
// Multipliers to try values without touching the source: hit=1.5 hold=1.2 stand=.9 strike=.8 cure=1.1 …
for (const d in E.TACTIC) { for (const k in E.TACTIC[d]) if (args[k]) E.TACTIC[d][k] *= +args[k]; for (const k of ['cure', 'vig', 'spread', 'inc', 'cost']) if (args[k]) DIFFS[d][k] *= +args[k]; }
const W0 = { con: 3, aire: .7, mar: .5, tier: .6, urb: .8, rur: .4, pobre: .6, inv: .4, ver: .3, hum: .5, calor: .9, frio: .9, arido: .7, rico: 1.6, adn: 2, sig: .6, fren: 1, def: 2.2, dur: 2.2, cap: 2, atb: 3, viento: .8, red: 1.4, muro: 1, drift: 1, err: -1.5, volver: 1, viejo: 1, joven: .7, caos: .4 };
const STYLE = {
  sigilo:  { early: { sig: 4, grav: -9, let: -160, con: 3 }, late: { let: 300, caos: 1.4, grav: -.3 }, turn: .3, ab: 1 },
  rapido:  { early: { con: 5, aire: 1.4, mar: 1, tier: 1.2, grav: -5, let: -120, sig: .3 }, late: { let: 300, caos: 1, con: 3, grav: 0 }, turn: .22, ab: .8 },
  caos:    { early: { con: 3.6, grav: -5, let: -110, caos: 1, sig: 1.5 }, late: { let: 160, caos: 5, grav: 0, fren: .8 }, turn: .1, ab: .7 },
  control: { early: { sig: 2, grav: -5, let: -120, con: 3, fren: 1 }, late: { fren: 4.5, let: 220, caos: 1, sig: 1, grav: -.4 }, turn: .2, ab: 1.4 }
};
// What each style thinks of the rule of a specialisation.
const LIKES = { sigilo: { latente: 3, olvido: 3, segunda: 1.5, bastion: 1, botin: 1 }, rapido: { oleadas: 3, desborde: 3, cadena: 3, pina: 2.5, latente: 1, botin: 1.5, legion: 2 }, caos: { muerte: 2.5, derrumbe: 3, terror: 3, legion: 2, oleadas: 1 }, control: { segunda: 3, olvido: 2.5, bastion: 2.5, gimnasio: 2, botin: 1, latente: 1.5 } };
export const play = (sThreat, sDiff, iSeed, sBot, oHook, oOpt = {}) => {
  let r = iSeed * 7919 + 13; const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; }; const bRnd = sBot === 'random', Q = STYLE[sBot];
  const aC = []; while (aC.length < 2) { const q = CONDITIONS[Math.floor(rnd() * CONDITIONS.length)]; if (!aC.includes(q.id) && !(q.not || []).includes(sThreat)) aC.push(q.id); }
  const aP = []; while (aP.length < 3) { const q = PERKS[Math.floor(rnd() * PERKS.length)]; if (!aP.includes(q.id) && !(q.not || []).includes(sThreat)) aP.push(q.id); }
  const LIKE = { sigilo: ['discreto', 'paciente', 'escala'], rapido: ['impaciente', 'cosmo', 'nomada'], caos: ['caotico', 'arranque', 'impaciente'], control: ['paciente', 'cazacerebros', 'estratega'] }; const sPerk = bRnd ? aP[0] : aP.find(k => LIKE[sBot].includes(k)) || aP[0];
  const probe = new Game({ sThreat, sDiff, iSeed, iOrigin: 0, aConds: aC, sPerk }); let iO = Math.floor(rnd() * COUNTRIES.length);
  if (!bRnd) { const a = COUNTRIES.map((p, i) => [probe.aEnv[i] * Math.pow(p.pop, .22) * (1 + p.links.length * .06) * (['ia', 'idea', 'nanobots'].includes(sThreat) ? 1 : 1.2 - p.health * .5) * (['zombies', 'alien'].includes(sThreat) ? 1.3 - p.mil : 1), i]).sort((x, y) => y[0] - x[0]); iO = a[Math.floor(rnd() * 10)][1]; }
  const g = new Game({ sThreat, sDiff, iSeed, iOrigin: iO, aConds: aC, sPerk }); let iDec = 0, iBuy = 0, nFitHit = 0;
  const lethalT = !THREATS[sThreat].oSim.domI;
  const late = () => !Q || g.nInf + g.nDead > Q.turn || g.nCure > .4;
  const wOf = () => ({ ...W0, ...(late() ? { fren: g.bCure ? 2.4 : 1, ...Q.late } : Q.early) });
  let sPlan = '';
  const val = (s, iLvl) => { const e = g.effOf(s, iLvl), w = wOf(); if (sPlan && args.nofeed !== '1') { const k = E.RULE_FUEL[THREATS[sThreat].aSpecs['def'.indexOf(sPlan)].sFlag]; if (k !== 'let' || late()) w[k] = Math.max(0, w[k] || 0) + 1.8 / E.FIT_NORM[k]; } let v = 0; for (const k in e) if (k !== 'rev') v += e[k] * (w[k] || 0) * (k === 'let' && !lethalT && w.let > 0 ? .25 : 1); v += (e.rev || 0) * (g.nCure > .15 ? 7 : 0); if (sThreat !== 'ia' && sThreat !== 'idea' && sThreat !== 'nanobots') { /* same weights */ }
    THREATS[sThreat].aSyn.forEach(q => { if (q.aIds.includes(s)) { const b = q.aIds.every(k => k === s || g.has(k)); if (b) { let n = 0; for (const k in q.oEff) n += q.oEff[k] * (w[k] || 0) * (k === 'let' && !lethalT ? .25 : 1); v += n + (E.isBadSyn(q) ? 0 : .4); } else if (!E.isBadSyn(q)) v += .15; } }); return v; };
  const planSpec = () => { if (sPlan) return sPlan; if (oOpt.spec) return sPlan = oOpt.spec; const a = 'def'.split('').map(b => [(bRnd ? rnd() : [0, 1, 2, 3, 4].reduce((n, i) => n + val(b + i) / (1 + i * .25), 0) * .35 + (LIKES[sBot][THREATS[sThreat].aSpecs['def'.indexOf(b)].sFlag] || 0)) , b]).sort((x, y) => y[0] - x[0]); return sPlan = a[0][1]; };
  const isGood = i => !E.isBadSyn(THREATS[sThreat].aSyn[i]);
  while (!g.bOver) {
    oHook?.(g);
    while (g.aPending.length) { const o = g.aPending[0]; let k = 0;
      if (o.t === 'ev') { iDec++; const a = g.assess(o.id, o.c).map((q, i) => [{ ...q, n: q.v }, i]).filter(q => q[0].k !== 'lock'); k = bRnd || args.ev === 'rnd' ? a[Math.floor(rnd() * a.length)][1] : args.ev === 'worst' ? a.map(q => [q[0].n, q[1]]).sort((x, y) => x[0] - y[0])[0][1] : a.map(q => [q[0].n + rnd() * .3, q[1]]).sort((x, y) => y[0] - x[0])[0][1]; }
      else if (o.t === 'card') { k = Math.floor(rnd() * o.a.length); iDec++; }
      else if (o.t === 'mut') { iDec++; if (!bRnd) { const b = o.a.map((s, i) => [val(s), i, g.weight(s)]).sort((x, y) => y[0] - x[0])[0]; k = b[0] < .3 || g.load() + b[2] > g.loadMax() + 1 ? -1 : b[1]; } }
      else if (o.t === 'proj') iDec++;
      else if (o.t === 'goal') { iDec++; const aH = g.reach(); k = bRnd ? Math.floor(rnd() * o.a.length) : o.a.map((q, i) => [q.rk * (q.hard > 1 ? .5 : 1) * (q.r === 'cure' ? 1.4 : 1) * (q.id === 'ahorro' ? .5 : 1) * (q.id === 'llegar' && aH[q.c] > q.days * 1.4 ? .5 : 1), i]).sort((x, y) => y[0] - x[0])[0][1]; if (args.nogoal) k = -1; }
      else if (o.t === 'last') { iDec++; const W = { sigilo: ['raices', 'naves'], rapido: ['aliento', 'naves'], caos: ['arda', 'aliento'], control: ['naves', 'arda'] }; const j = bRnd ? -1 : o.a.findIndex(s => W[sBot].includes(s)); k = args.nolast ? -1 : j < 0 ? Math.floor(rnd() * o.a.length) : j; }
      else if (o.t === 'quit') k = 0;
      g.resolve(k); }
    // Strategy layer: course, council plans and strongholds.
    if (g.iDay % 5 === 2) {
      if (!args.noaim && !g.aimWait() && (g.iAimC < 0 || g.aC[g.iAimC].was || g.iDay > g.iAimDay + 60) && g.nCountries < 170) {
        if (bRnd) { if (rnd() < .15) g.setAim(g.choose(i => !g.aC[i].was)); }
        else { const aH = g.reach(), o = g.oGoal?.id === 'llegar' && !g.aC[g.oGoal.c].was ? g.oGoal.c : -1; let b = o, n = 0; if (o < 0) for (let i = 0; i < COUNTRIES.length; i++) if (!g.aC[i].was && aH[i] < 160) { const p = COUNTRIES[i], v = (Math.pow(p.popShare, .5) * g.aEnv[i] + (sBot === 'control' ? 1.2 : .5) * Math.pow(p.rc, .5) + .02 * p.links.length * (g.aC[i].land ? 1 : .3) + .25 * ({ sigilo: { base: 1.4, cruce: 1 }, rapido: { hub: 2, mass: 1.6, cruce: 1 }, caos: { hub: 1, mass: 1.5 }, control: { lab: 2.4 } }[sBot][E.PRIZE_OF[i]] || .5)) / (12 + aH[i]); if (v > n) { n = v; b = i; } } if (b >= 0) g.setAim(b); } }
      if (g.oPlan && !args.noveto && g.nPoints > g.vetoCost() * (bRnd ? 1 : 1.5) && (bRnd ? rnd() < .06 : g.nVetoes < 9 && g.oPlan.d - g.iDay < 16 && g.planImpact().harm > +(args.harm || .2))) { g.veto(); iDec++; }
      if (!args.nosiege && g.aBast?.length && !g.siegeWait() && g.nPoints >= g.siegeCost() && (!bRnd || rnd() < .3)) { const b = g.aBast.filter(q => q.h > 0).sort((x, y) => (bRnd ? rnd() - .5 : (g.siegeHit(y) / y.h) * (y.k === 'lab' && g.nCure < 1 ? 1.5 : 1) - (g.siegeHit(x) / x.h) * (x.k === 'lab' && g.nCure < 1 ? 1.5 : 1)))[0]; if (b) { g.siege(b.c); iDec++; } }
    }
    if (g.iDay % 5 === 0) {
      g.aPicks.slice().forEach(o => { if (rnd() < (bRnd ? .35 : .5)) g.collect(o.id); });
      const a = g.available().filter(s => s < 'd' || args.nospec !== '1' && oOpt.spec !== '-' && s[0] === (g.spec() || planSpec()));
      if (a.length) { if (bRnd) { const s = a[Math.floor(rnd() * a.length)]; if (rnd() < .5) { if (rnd() < .2 && g.aOwned.length) { const k = g.aOwned[Math.floor(rnd() * g.aOwned.length)]; if (g.level(k, rnd() < .5 ? 1 : 2)) iBuy++; } else if (g.nPoints >= g.cost(s)) { g.buy(s); iBuy++; } } }
        else {
          // Points and load are both scarce: rate every option by what it gives for each.
          const nRoom = g.loadMax() - g.load(), fnRate = (v, c, l) => v / Math.sqrt(c) / (1 + Math.max(0, l) * (nRoom < 4 ? .3 : .1)); const aOpt = a.map(s => ({ s, c: g.cost(s), l: g.weight(s), v: val(s) + (s >= 'd' ? (s[1] === '0' || s[1] === '4' ? 2 : 1) : 0) }));
          if (args.nolvl !== '1') g.aOwned.forEach(s => { if (!g.mLvl[s]) { const c = g.lvlCost(s), v0 = val(s, 0); for (const k of [1, 2]) aOpt.push({ s, k, c, l: g.weight(s, k) - g.weight(s), v: val(s, k) - v0 + (nRoom < 3 ? .5 * (g.weight(s) - g.weight(s, k)) : 0) }); } });
          aOpt.forEach(q => { q.r = fnRate(q.v, q.c, q.l); }); const b = aOpt.sort((x, y) => y.r - x.r)[0];
          if (b.r > .02 && g.nPoints >= b.c + (g.iDay > 80 ? 3 : 0)) { if (b.l <= nRoom + .6 || b.v > 1.9 + (b.l - nRoom) * .8) { if (b.k) g.level(b.s, b.k); else g.buy(b.s); iBuy++; }
            else { // Make room: drop the least useful upgrade nothing depends on.
              const d = g.aOwned.filter(s => !(s >= 'd' && s[1] === '0')).map(s => [val(s) / g.weight(s), s]).sort((x, y) => x[0] - y[0]).slice(0, 4).find(q => q[0] < b.v / Math.max(.5, b.l) * .6); if (!b.k && d && g.nPoints > b.c + 6 && g.drop(d[1])) { g.buy(b.s); iBuy++; } } } } }
      if (g.aProj.length && !g.abReady('sabotaje') && g.nPoints >= g.abCost('sabotaje') && (bRnd ? rnd() < .1 : true)) { const q = g.aProj.slice().sort((x, y) => y.p - x.p)[0]; if (q.p > .35 || bRnd) { g.use('sabotaje', q.c); iDec++; } }
      if (!args.noab || sThreat === 'alien') for (const q of THREATS[sThreat].aAbilities) {
        const n = g.abCost(q.sId); if (!bRnd && n > q.nCost * 1.7) continue; if (g.abReady(q.sId) || g.nPoints < n * (n ? 1.6 / (Q?.ab || 1) : 1)) continue; if (bRnd && rnd() > .1) continue;
        let c = -1; const id = q.sId, free = i => g.aC[i].I < 1e-4 && g.aC[i].D < .3;
        if (bRnd) c = g.choose(i => q.sTarget === 'none' || g.abTarget(id, i));
        else if (['brote', 'suministro', 'update', 'enjambre', 'viral', 'refugio'].includes(id)) { c = g.choose(i => free(i) && g.iDay > 60, i => COUNTRIES[i].popShare * g.aEnv[i] * (g.aC[i].air ? .4 : 1.5)); if (c < 0) continue; }
        else if (id === 'desembarco') c = g.choose(i => g.aC[i].I + g.aC[i].D < .8, i => COUNTRIES[i].popShare ** .8 / (.1 + g.force(i)) ** 1.6 * (1 + COUNTRIES[i].links.filter(j => g.aC[j].I > .1).length));
        else if (['colapso', 'ciber', 'ridiculo', 'abduccion', 'crisis'].includes(id)) { if (!g.bCure || g.nCure >= 1) continue; const t = COUNTRIES.map((p, i) => [g.abTarget(id, i) ? g.research(i) * (g.aProj.some(z => z.c === i) ? 3 : 1) : 0, i]).sort((x, y) => y[0] - x[0])[0]; if (t[0] < .004) continue; c = t[1]; }
        else if (id === 'cepa' || id === 'plasmido') { if (!g.bCure || g.nCure < .2 || g.nCure >= 1) continue; }
        else if (id === 'despertar') { if (g.nInf < .15) continue; } else if (id === 'checksum') { if (g.nMeter < .82) continue; } else if (id === 'influencer') { if (g.nMeter > .5) continue; }
        else if (id === 'espora') { if (g.nCure < .5) continue; c = g.choose(i => g.abTarget(id, i), i => COUNTRIES[i].pop); }
        else if (id === 'marcha') c = g.choose(i => g.aC[i].I < .01 && g.abTarget(id, i), i => COUNTRIES[i].popShare / (.1 + g.force(i)));
        else if (id === 'rayo') c = g.choose(i => g.aC[i].I > .05 && g.aC[i].I < .8, i => g.force(i) * COUNTRIES[i].popShare);
        else if (id === 'esporada') { const t = COUNTRIES.map((p, i) => [g.aC[i].I > 2e-3 ? g.windTargets(i, 1.8).filter(free).length : 0, i]).sort((x, y) => y[0] - x[0])[0]; if (!t[0]) continue; c = t[1]; }
        else c = g.choose(i => g.abTarget(id, i), i => COUNTRIES[i].pop);
        if (q.sTarget !== 'none' && c < 0) continue; if (g.use(id, c)) iDec++;
      }
    }
    if (g.iDay % 5 === 0) g.aFx = [];
    g.step();
  }
  return { g, iDec, iBuy };
};
export const BOTS = ['random', 'sigilo', 'rapido', 'caos', 'control'];
if (process.argv[1].endsWith('/sim.mjs')) {
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1]; const N = +(args.n || 8), aT = args.t ? args.t.split(',') : THREAT_IDS, d = args.d || 'epidemia', aB = args.b ? args.b.split(',') : BOTS; const out = {}; const oTot = {};
  for (const t of aT) { const a = []; for (const b of aB) { const R = []; for (let i = 0; i < N; i++) R.push(play(t, d, 1000 + i * 37, b)); const w = R.filter(q => q.g.bWon).length; oTot[b] = (oTot[b] || 0) + w; a.push(`${b} ${String(Math.round(w / N * 100)).padStart(3)}% d${med(R.map(q => q.g.iDay))} u${med(R.map(q => q.g.aOwned.length))}+${med(R.map(q => Object.keys(q.g.mLvl).length))} L${med(R.map(q => q.g.load())).toFixed(0)}`); if (args.min) a.push(`${med(R.map(q => (q.g.iDay * DIFFS[d].secDay + q.iDec * 14 + q.iBuy * 15) / 60)).toFixed(0)}min`); } console.log(d.slice(0, 5), t.padEnd(9), a.join(' | ')); }
  console.log(d.slice(0, 5), 'TOTAL    ', aB.map(b => `${b} ${Math.round(oTot[b] / N / aT.length * 100)}%`).join(' | '));
}
