// Strategy layer on top of the engine. Everything here gives the player a decision with a visible price:
//   course      which country to push towards, with an estimate of when you would arrive
//   plans       the world council announces its measures in advance, and there are several ways to stop them
//   errands     short goals, one out of three, with a reward chosen beforehand
//   last stand  three strongholds with their own weakness: taking them all ends the game
//   last card   one desperate choice when the answer to you is almost ready
const TACTIC = {
  brote:       { lead: 40, veto: 5, goal: 27, siege: 8, hold: .9, stand: .52, strike: 50, hit: 1.1 },
  epidemia:    { lead: 30, veto: 5, goal: 32, siege: 9, hold: 1.15, stand: .44, strike: 26, hit: 2.6 },
  catastrofe:  { lead: 26, veto: 5, goal: 36, siege: 10, hold: 1.15, stand: .42, strike: 27, hit: 2.5 },
  apocalipsis: { lead: 22, veto: 5, goal: 40, siege: 11, hold: 1.15, stand: .42, strike: 27, hit: 2.4 }
};
const AIM_WAIT = 20, SIEGE_WAIT = 9;
const SUBS = { 'Southern Asia': 'el sur de Asia', 'Eastern Asia': 'Asia oriental', 'North America': 'América del Norte', 'South-Eastern Asia': 'el Sudeste Asiático', 'Western Africa': 'África occidental', 'South America': 'Sudamérica', 'Eastern Europe': 'Europa del Este', 'Eastern Africa': 'África oriental', 'Northern Africa': 'el norte de África', 'Middle Africa': 'África central', 'Western Asia': 'Oriente Próximo', 'Western Europe': 'Europa occidental', 'Northern Europe': 'el norte de Europa', 'Southern Africa': 'el sur de África', 'Southern Europe': 'el sur de Europa', 'Central Asia': 'Asia Central', 'Central Europe': 'Europa central', 'Southeast Europe': 'los Balcanes', 'Central America': 'Centroamérica', Caribbean: 'el Caribe' };

// ---------- What each kind of country gives when you reach it on purpose ----------
const PRIZES = {
  lab:   { sIcon: 'microscope', n: 'Potencia científica', d: 'Su investigación queda a la mitad 150 días y la respuesta retrocede un 4 %.', run: (g, c) => { g.mod('res', -.5, 150, { c }); if (g.bCure && g.nCure < 1) g.cure(-.04); } },
  hub:   { sIcon: 'airplane-departure', n: 'Nudo de viajes', d: 'Todas tus rutas funcionan un 55 % mejor durante 80 días.', run: g => { ['aire', 'mar', 'tier', 'viento'].forEach(k => g.mod(k, .55, 80)); } },
  mass:  { sIcon: 'three-friends', n: 'Gigante de población', d: 'Creces allí el doble de rápido durante 110 días.', run: (g, c) => { g.mod('con', 1.6, 110, { c }); } },
  mil:   { sIcon: 'battle-tank', n: 'Potencia militar', d: 'Sus fuerzas llegan tarde: la mitad de ejército 130 días.', run: (g, c) => { g.mod('mil', -.5, 130, { c }); g.mod('con', .5, 60, { c }); } },
  isla:  { sIcon: 'island', n: 'País aislado', d: '+8 puntos, y sus vecinos de vuelo no cierran en 90 días.', run: (g, c) => { g.pts(8); AIR_LINKS.forEach(([i, j]) => { const k = i === c ? j : j === c ? i : -1; if (k >= 0) { g.aC[k].hold = g.iDay + 90; } }); } },
  cruce: { sIcon: 'crossroad', n: 'Cruce de caminos', d: 'Sus vecinos abren fronteras y no las cierran en 100 días.', run: (g, c) => { COUNTRIES[c].links.concat(c).forEach(j => { const o = g.aC[j]; if (!o.fort) o.air = o.sea = o.land = true; o.hold = g.iDay + 100; }); } },
  base:  { sIcon: 'coins', n: 'País discreto', d: '+6 puntos y nadie sospecha: su alerta baja a cero.', run: (g, c) => { g.pts(6); g.aware(c, -1); } }
};
const PRIZE_OF = COUNTRIES.map(p => p.rcRank <= 11 ? 'lab' : p.hubRank <= 25 ? 'hub' : p.popRank <= 34 ? 'mass' : p.mil > .55 ? 'mil' : p.remote ? 'isla' : p.links.length >= 5 ? 'cruce' : 'base');

// ---------- Errands ----------
// make(g) returns the terms, or null when it makes no sense today; val(g, o) is the progress towards o.n.
// hard: 0 likely, 1 tight, 2 difficult. fail(g, o) ends it early.
const inSub = (g, s) => COUNTRIES.reduce((n, p, i) => n + (p.sub === s && g.aC[i].was ? 1 : 0), 0);
const nBuys = g => g.aOwned.length + Object.keys(g.mLvl).length;
const GOALS = [
  { id: 'llegar', sIcon: 'flag-objective', w: 3, make: g => { const a = g.reach(), c = g.choose(i => g.aC[i].I <= 0 && !g.aC[i].was && a[i] > 14 && a[i] < 110, i => Math.pow(COUNTRIES[i].pop, .3) * (1 + COUNTRIES[i].rich)); if (c < 0) return null; const nDays = Math.round(clamp(a[c] * 1.05, 30, 80) / 5) * 5; return { c, n: 1, days: nDays, hard: a[c] < nDays * .7 ? 0 : a[c] < nDays * 1.2 ? 1 : 2, s: `Llega a ${COUNTRIES[c].n}`, tip: 'Ponle rumbo o entra a la fuerza con una acción.' }; }, val: (g, o) => g.aC[o.c].was ? 1 : 0 },
  { id: 'region', sIcon: 'world', w: 2.4, make: g => { const aD = g.reach(), a = Object.keys(SUBS).map(s => { const aN = COUNTRIES.map((p, i) => p.sub === s && !g.aC[i].was ? aD[i] : -1).filter(n => n >= 0).sort((x, y) => x - y); return [s, aN.length >= 4 ? aN[2] : 999, inSub(g, s)]; }).filter(q => q[1] > 18 && q[1] < 85); if (!a.length) return null; const q = a[Math.floor(g.rnd() * a.length)], nDays = Math.round(clamp(q[1] * 1.3, 40, 85) / 5) * 5; return { sub: q[0], v0: q[2], n: 3, days: nDays, hard: q[1] < nDays * .65 ? 0 : 1, s: `Llega a 3 países más en ${SUBS[q[0]]}`, tip: 'Un rumbo en esa zona tira de todos sus vecinos.' }; }, val: (g, o) => inSub(g, o.sub) - o.v0 },
  { id: 'remotos', sIcon: 'island', w: 1.4, make: g => { const k = COUNTRIES.filter((p, i) => p.remote && !g.aC[i].was).length; if (k < 4 || g.nCountries < 25) return null; return { v0: k, n: 2, days: 75, hard: 1, s: 'Llega a 2 países aislados', tip: 'Islas y otros sitios sin frontera por tierra.' }; }, val: (g, o) => o.v0 - COUNTRIES.filter((p, i) => p.remote && !g.aC[i].was).length },
  { id: 'gente', sIcon: 'three-friends', w: 2, make: g => { if (g.iDay < 50 || !(g.nPaceI > 2e-5) || g.nInf + g.nDead > .6) return null; const n = clamp(g.nPaceI * 40 * 1.35, .002, .25); return { v0: g.nInf + g.nDead, n, pop: true, days: 40, hard: 1, s: `Alcanza a ${fmtMill(n * WORLD_POP)} de personas más`, tip: 'Es un tercio más de lo que llevas de ritmo.' }; }, val: (g, o) => g.nInf + g.nDead - o.v0 },
  { id: 'oculto', sIcon: 'hidden', w: 2.6, make: g => g.bDetected || g.iDay < 20 ? null : { v0: g.iDay, n: 40, days: 41, hard: 1, s: 'Sigue 40 días sin que te descubran', tip: 'Cuidado con las mejoras que te hacen visible.' }, val: (g, o) => g.iDay - o.v0, fail: g => g.bDetected },
  { id: 'lab', sIcon: 'microscope', w: 2.4, make: g => { if (!g.bCure || g.nCure > .85) return null; const c = g.topResearch(), r = g.research(c); if (r < .01) return null; return { c, v0: r, n: 1, days: 60, hard: 1, s: `Recorta un tercio la investigación de ${COUNTRIES[c].n}`, tip: 'Caos, contagio o una acción contra sus laboratorios.' }; }, val: (g, o) => clamp((1 - g.research(o.c) / o.v0) / .33, 0, 1) },
  { id: 'caida', sIcon: 'capitol', w: 1.8, make: g => { if (g.nOrder > .82 || g.oStats.fallen > 120) return null; const n = clamp(Math.round(2 + g.oStats.fallen * .22), 2, 14); return { v0: g.oStats.fallen, n, days: 50, hard: 1, s: `Haz caer ${n} gobiernos más`, tip: 'El desorden se contagia entre vecinos.' }; }, val: (g, o) => g.oStats.fallen - o.v0 },
  { id: 'gotas', sIcon: 'drop', w: 1.6, make: g => ({ v0: g.oStats.picks, n: 4, days: 60, hard: 0, s: 'Recoge 4 gotas del mapa', tip: 'Salen sobre los países donde ya estás.' }), val: (g, o) => g.oStats.picks - o.v0 },
  { id: 'sinergia', sIcon: 'atomic-slashes', w: 2, make: g => g.aSynOn.length > 9 ? null : { v0: g.aSynOn.length, n: 1, days: 80, hard: 1, s: 'Activa una sinergia nueva', tip: 'Mira qué mejoras reaccionan con las que ya tienes.' }, val: (g, o) => g.aSynOn.length - o.v0 },
  { id: 'ahorro', sIcon: 'piggy-bank', w: 1.8, make: g => g.iDay < 45 ? null : { v0: g.iDay, v1: nBuys(g), n: 30, days: 31, hard: 0, s: 'Pasa 30 días sin comprar mejoras', tip: 'Las acciones y las mutaciones gratis no cuentan.' }, val: (g, o) => g.iDay - o.v0, fail: (g, o) => nBuys(g) - (g.nGifts || 0) > o.v1 },
  { id: 'veto', sIcon: 'gavel', w: 2, make: g => g.iAlert < 2 ? null : { v0: g.oStats.dropped || 0, n: 1, days: 70, hard: 1, s: 'Tumba un plan del consejo', tip: 'Pagando, atacando a quien lo promueve o bajando la alerta.' }, val: (g, o) => (g.oStats.dropped || 0) - o.v0 },
  { id: 'cepa', sIcon: 'dna1', w: 1.6, only: ['virus'], make: g => g.nMeter < .45 ? null : ({ v0: g.oStats.muts, n: 1, days: 90, hard: 0, s: 'Acepta una mutación gratis', tip: 'Llega con la deriva genética o forzando un salto de cepa.' }), val: (g, o) => g.oStats.muts - o.v0 },
  { id: 'atb', sIcon: 'medicine-pills', w: 2, only: ['bacteria'], make: g => g.resist() > .75 || !g.bDetected ? null : { v0: g.resist(), n: .1, share: true, days: 60, hard: 1, s: 'Sube 10 puntos tu resistencia', tip: 'Cuanto más te tratan, más aprendes.' }, val: (g, o) => g.resist() - o.v0 },
  { id: 'redh', sIcon: 'linked-rings', w: 2, only: ['hongo'], make: g => g.nMeter < .04 || g.nMeter > .8 ? null : { v0: Math.round(g.nMeter * 150), n: 12, days: 60, hard: 1, s: 'Une 12 países más a tu red', tip: 'Cuentan los que se tocan por tierra.' }, val: (g, o) => Math.round(g.nMeter * 150) - o.v0 },
  { id: 'cuartel', sIcon: 'battle-tank', w: 2, only: ['zombies', 'alien'], make: g => { const c = g.choose(i => g.aC[i].I < .1 && COUNTRIES[i].mil > .62 && COUNTRIES[i].links.some(j => g.aC[j].I > .05), i => COUNTRIES[i].mil); return c < 0 ? null : { c, n: .3, share: true, days: 70, hard: 2, s: `Ocupa el 30 % de ${COUNTRIES[c].n}`, tip: 'Tiene un ejército serio. Debilítalo antes.' }; }, val: (g, o) => g.aC[o.c].I + g.aC[o.c].D * .5 },
  { id: 'riqueza', sIcon: 'gold-stack', w: 2, only: ['ia'], make: g => g.nMeter > .8 || g.nMeter < .02 ? null : { v0: g.nMeter, n: .1, share: true, days: 50, hard: 1, s: 'Controla otro 10 % de la economía', tip: 'Los países ricos pesan más.' }, val: (g, o) => g.nMeter - o.v0 },
  { id: 'purga', sIcon: 'recycle', w: 2, only: ['nanobots'], make: g => g.iDay < 60 ? null : { v0: g.iDay, v1: g.oStats.purges, n: 50, days: 51, hard: 1, s: 'Pasa 50 días sin una purga', tip: 'Vigila el error de copia.' }, val: (g, o) => g.iDay - o.v0, fail: (g, o) => g.oStats.purges > o.v1 },
  { id: 'moda', sIcon: 'star-struck', w: 2, only: ['idea'], make: () => ({ v0: 0, n: 16, k: 0, days: 60, hard: 1, s: 'Suma 16 días con la moda por encima del 65 %', tip: 'Ficha a un famoso cuando empiece a bajar.' }), val: (g, o) => { if (o.iLast !== g.iDay) { o.iLast = g.iDay; if (g.nMeter > .65) o.k++; } return o.k; } }
];
// Rewards. The harder the errand, the bigger the prize (nK).
const REWARDS = [
  { id: 'pts', sIcon: 'coins', w: 3, run: (g, k, o) => g.pts(o.nPts), make: (g, k) => ({ nPts: Math.round((13 + Math.min(18, g.iDay * .04)) * k) }), txt: o => `+${o.nPts} puntos` },
  { id: 'cure', sIcon: 'broken-heart-zone', w: 2.2, ok: g => g.bCure && g.nCure > .08 && g.nCure < 1, make: (g, k) => ({ nCut: Math.round(9 * k) / 100 }), txt: o => `La respuesta retrocede un ${Math.round(o.nCut * 100)}\u00A0%`, run: (g, k, o) => g.cure(-o.nCut) },
  { id: 'carga', sIcon: 'weight-lifting-up', w: 1.6, ok: g => g.load() > g.loadMax() - 7, make: (g, k) => ({ nLoad: k > 1.4 ? 3 : 2 }), txt: o => `+${o.nLoad} de carga para siempre`, run: (g, k, o) => { g.nLoadUp += o.nLoad; } },
  { id: 'rebaja', sIcon: 'price-tag', w: 1.8, make: (g, k) => ({ nOff: k > 1.4 ? 3 : 2 }), txt: o => `${o.nOff} mejoras a mitad de precio`, run: (g, k, o) => { g.iDiscount = Math.max(0, g.iDiscount) + o.nOff; } },
  { id: 'sigilo', sIcon: 'invisible', w: 1.8, ok: g => !g.bDetected || g.nAware < .6, make: (g, k) => ({ nSig: Math.round(25 * k) / 100 }), txt: o => `+${Math.round(o.nSig * 100)} de sigilo durante 120 días`, run: (g, k, o) => g.mod('sig', o.nSig, 120) },
  { id: 'accion', sIcon: 'bolt-eye', w: 1.6, make: (g, k) => ({ nFree: k > 1.4 ? 2 : 1 }), txt: o => o.nFree > 1 ? 'Acciones listas y las 2 próximas, gratis' : 'Acciones listas y la próxima, gratis', run: (g, k, o) => { g.mCd = {}; g.nFreeAct += o.nFree; } },
  { id: 'regalo', sIcon: 'present', w: 1, ok: g => g.load() + 2 <= g.loadMax(), make: () => ({}), txt: () => 'Una mejora al azar, gratis', run: g => { g.freeUpgrade(); } }
];

// ---------- Last stand ----------
// up: what makes your assaults stronger there. Each stronghold helps the world while it stands,
// and every few weeks the ones still standing strike back together.
const BASTIONS = {
  lab: { sIcon: 'microscope', s: 'Ciencia', n: 'Ciudadela científica', d: 'La respuesta va un 40 % más rápida.', up: 'sig fren', tip: 'Cede con sigilo o con mejoras que frenan la respuesta.', sHit: 'la respuesta da un salto' },
  mil: { sIcon: 'locked-fortress', s: 'Ejército', n: 'Mando unificado', d: 'Creces un 18 % menos en todo el mundo.', up: 'let def', tip: 'Cede con letalidad o aguante.', sHit: 'reconquista los países donde eres más fuerte' },
  ref: { sIcon: 'greenhouse', s: 'Refugio', n: 'Gran refugio', d: 'Cada día pone a salvo a gente de todos los países.', up: 'caos con', tip: 'Cede con caos o con puro contagio.', sHit: 'evacúa a parte de los supervivientes' }
};

// ---------- Last card ----------
const LAST = [
  { id: 'naves', sIcon: 'burning-embers', n: 'Quemar las naves', d: 'Pierdes tus dos mejoras más pesadas. La respuesta retrocede un 35 %.', run: g => { const a = g.aOwned.filter(s => !(s >= 'd' && s[1] === '0')).sort((x, y) => g.weight(y) - g.weight(x)).slice(0, 2); g.aOwned = g.aOwned.filter(s => !a.includes(s)); a.forEach(s => { delete g.mLvl[s]; }); g.aSynOn = g.aSynOn.filter(i => THREATS[g.T].aSyn[i].aIds.every(k => g.has(k))); g.cure(-.35); return `Renuncias a ${a.map(s => g.up(s).sName).join(' y ')}. En los laboratorios nadie entiende nada.`; } },
  { id: 'aliento', sIcon: 'fire-dash', n: 'Último aliento', d: 'Creces mucho más durante 90 días. Se acabó esconderse: alerta máxima.', run: g => { g.mod('con', 2.4, 90); g.mod('tier', 1, 90); g.aware(null, .5); return 'Todo a la vez, en todas partes y con las luces encendidas.'; } },
  { id: 'raices', sIcon: 'nested-eclipses', n: 'Echar raíces', d: 'Tus 25 países más poblados aguantan 170 días la respuesta. Creces algo menos para siempre.', run: g => { COUNTRIES.map((p, i) => [g.aC[i].I * p.popShare, i]).sort((x, y) => y[0] - x[0]).slice(0, 25).forEach(([n, i]) => { if (n > 0) g.aC[i].spore = 1; }); g.perm({ con: -.15 }); return 'Que vengan. Tendrán que buscar muy abajo.'; } },
  { id: 'arda', sIcon: 'explosion-rays', n: 'Que arda todo', d: 'Los diez países que más investigan se quedan sin orden. Te cuesta todos tus puntos.', run: g => { COUNTRIES.map((_, i) => [g.research(i), i]).sort((x, y) => y[0] - x[0]).slice(0, 10).forEach(([, i]) => { g.order(i, -.6); g.mod('res', -.5, 120, { c: i }); }); g.nPoints = 0; return 'Diez capitales, una sola noche.'; } },
  { id: 'futuro', sIcon: 'coins', n: 'Vender el futuro', d: '+70 puntos ahora. El resto de la partida ingresas la mitad.', run: g => { g.pts(70); g.perm({ adn: -.5 }); return 'Mañana ya se verá. Si hay mañana.'; } }
];

const fmtMill = n => n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} mil` : `${(n / 1e6).toLocaleString('es-ES', { maximumFractionDigits: n < 1e7 ? 1 : 0 })} ${n >= 1.5e6 ? 'millones' : 'millón'}`;

Object.assign(Game.prototype, {
  // Fills whatever is missing, so games saved before this layer existed go on.
  initTactics() {
    const o = { iAimC: -1, iAimDay: -99, oPlan: null, nVetoes: 0, oGoal: null, iNextGoal: this.iDay + 24 + this.iSeed % 9, sLastGoal: '', nLoadUp: 0, nFreeAct: 0, nGifts: 0, aBast: null, iStrike: 0, iSiege: 0, nSieges: 0, bLast: 0, nPace: 0, nPaceI: 0, iPlans: 0 };
    for (const k in o) if (this[k] === undefined) this[k] = o[k]; this.aAim = null; for (const k of ['aims', 'goals', 'dropped', 'bast', 'strikes']) this.oStats[k] ||= 0;
  },
  tactic() { return TACTIC[this.sDiff]; },

  // ---------- Course ----------
  aimK() {
    const c = this.iAimC; if (this.aAim?.c === c) return this.aAim.a; let a = null;
    if (c >= 0) { const p = COUNTRIES[c], aNear = new Set(p.links), aFar = new Set(); AIR_LINKS.forEach(([i, j]) => { if (i === c) aFar.add(j); if (j === c) aFar.add(i); }); SEA_LINKS.forEach(([i, j]) => { if (i === c) aFar.add(j); if (j === c) aFar.add(i); }); a = COUNTRIES.map((q, i) => i === c ? 4.2 : aNear.has(i) || q.sub === p.sub ? 2 : aFar.has(i) ? 1.2 : .75); }
    this.aAim = { c, a }; return a;
  },
  aimWait() { return this.iAimC < 0 || this.aC[this.iAimC].was ? 0 : Math.max(0, this.iAimDay + AIM_WAIT - this.iDay); },
  setAim(c) { if (c === this.iAimC) return false; if (this.aimWait() > 0) return false; this.iAimC = c; this.iAimDay = this.iDay; return true; },
  prize(c) { const k = PRIZE_OF[c]; return k === 'mil' && !THREATS[this.T].oSim.milKill ? PRIZES.base : PRIZES[k]; },
  aimDone(c) { const q = this.prize(c); this.pts(2); q.run(this, c); this.recalc(); this.oStats.aims++; this.aFx.push({ k: 'aim', c }); this.news(`Rumbo cumplido: ${COUNTRIES[c].n}. ${q.d}`, 1); },
  // Expected days until each country is reached: runs the world forward in steps of 5 days with today's build,
  // letting you grow where you are and jump along every open route.
  reach(iAim) {
    const iOld = this.iAimC, oOld = this.aAim, aO = this.aC; if (iAim !== undefined) this.iAimC = iAim; const aIn = COUNTRIES.map(() => []);
    this.routes((i, j, k, n) => { const I = aO[i].I; aIn[j].push(i, n / Math.pow(I < 1e-6 ? 1 : I, .45)); }, 1);
    if (this.T === 'hongo') { const aK = this.aimK(); for (let i = 0; i < N_COUNTRIES; i++) { const a = this.windTargets(i), n = .0024 * .45 * (1 + this.S.viento * 1.9), w = a.reduce((s, j) => s + (aK ? aK[j] : 1), 0); a.forEach(j => { aIn[j].push(i, n * (aK ? aK[j] : 1) / w); }); } }
    this.aC = aO.map(o => o.I > 1e-6 ? o : { ...o, I: 1e-5 }); const nK = this.threatK(), oS = THREATS[this.T].oSim; const aG = COUNTRIES.map((p, i) => clamp((this.grow(i, nK) - (oS.milKill ? this.shot(i) : 0) - this.fades(i)) / this.aC[i].I - this.lethal(i), -.05, .25));
    this.aC = aO; this.iAimC = iOld; this.aAim = oOld;
    const nMax = 420, nStep = 5, aI = aO.map(o => o.I > 1e-6 ? o.I : 0), aD = aI.map(n => n > 0 ? 0 : 9999), aH = new Float64Array(N_COUNTRIES);
    for (let t = nStep; t <= nMax; t += nStep) {
      const aP = aI.map(n => n > 0 ? Math.pow(n, .45) * nStep : 0); let aNew = null; for (let j = 0; j < N_COUNTRIES; j++) if (aI[j] <= 0) { const a = aIn[j]; let h = 0; for (let k = 0; k < a.length; k += 2) h += aP[a[k]] * a[k + 1]; aH[j] += h; if (aH[j] >= 1) { aD[j] = t - nStep * (aH[j] - 1) / h + 4; (aNew ||= []).push(j); } }
      for (let i = 0; i < N_COUNTRIES; i++) if (aI[i] > 0) aI[i] = Math.min(.7, aI[i] * Math.exp(aG[i] * nStep)); aNew?.forEach(j => { aI[j] = 1e-5; });
    }
    for (let j = 0; j < N_COUNTRIES; j++) if (aD[j] === 9999 && aH[j] > 1e-4) aD[j] = Math.min(9000, nMax / aH[j]); return aD;
  },
  // Where the push towards your course starts: the best route open today, or the closest country you hold.
  aimSource() {
    const c = this.iAimC; if (c < 0 || this.aC[c].was) return null; let o = null, n = 0; this.routes((i, j, k, v) => { if (j === c && v > n) { n = v; o = { a: i, k }; } }); if (o) return o;
    let nD = 1e9; for (let i = 0; i < N_COUNTRIES; i++) if (this.aC[i].I > 1e-4) { let dx = Math.abs(COUNTRIES[i].cx - COUNTRIES[c].cx); dx = Math.min(dx, MAP_W - dx); const d = Math.hypot(dx, COUNTRIES[i].cy - COUNTRIES[c].cy); if (d < nD) { nD = d; o = { a: i, k: 'land' }; } } return o;
  },
  // Best destination of each kind: the most weight for the fewest days.
  suggestAim() {
    const aD = this.reach(), mBest = {}, nLim = Math.max(200, 3 * aD.reduce((n, d, i) => this.aC[i].was ? n : Math.min(n, d), 9999)); for (let i = 0; i < N_COUNTRIES; i++) { const p = COUNTRIES[i]; if (this.aC[i].was || aD[i] > nLim || aD[i] > 9000) continue; const s = this.prize(i).n, v = (.25 + Math.pow(p.popShare, .5) * 6 + p.rc * 6 + p.links.length * .03) * (.3 + this.affinity(i)) / (15 + aD[i]); if (!mBest[s] || v > mBest[s].v) mBest[s] = { c: i, v, d: aD[i] }; }
    return Object.values(mBest).sort((x, y) => x.d - y.d);
  },
  // Days to the goal and days to the answer, at the pace of the last weeks.
  race() { const nLeft = this.nTarget - this.nDom; return { me: this.nPace > 1e-5 ? nLeft / this.nPace : 9999, they: this.nCure >= 1 ? 0 : this.bCure && this.nCureDay > 0 ? (1 - this.nCure) / this.nCureDay : 9999 }; },

  // ---------- Council plans ----------
  planSup() { const o = this.oPlan; if (!o) return 0; const q = o.c >= 0 ? this.aC[o.c] : null; return clamp(1 - o.h - (q ? 1.2 * (q.I + q.D) + .7 * (1 - q.o) : 0), 0, 1); },
  stepPlans(oD) {
    const q = this.oPlan; if (this.iAlert < 2) { if (q) this.dropPlan('El consejo pierde el interés'); return; }
    if (!q) { if (this.iDay >= this.iNextPolicy - this.tactic().lead) this.announce(oD); return; }
    if (this.iNextPolicy > q.d) { q.d = this.iNextPolicy; this.news('El consejo aplaza la votación', 1); }
    if (this.planSup() < .4) { this.pts(4); this.dropPlan(`${COUNTRIES[q.c]?.n || 'Quien lo promovía'} ya no puede sacarlo adelante`); return; }
    if (this.iDay >= q.d) { this.passPlan(oD, q); }
  },
  announce(oD) {
    const nExp = this.sDiff === 'apocalipsis' ? 2.2 : this.sDiff === 'catastrofe' ? 1.6 : 1, a = POLICIES.filter(q => (!q.only || q.only.includes(this.T)) && !(q.not || []).includes(this.T) && !this.aPol.some(z => z.id === q.id)).map(q => [q, Math.pow(Math.max(0, q.w(this)), nExp)]).filter(q => q[1] > 0), oR = this.rates(); a.forEach(q => { q[1] *= .3 + Math.min(1.5, this.planImpact(q[0], oR).harm * 3); }); if (!a.length) { this.iNextPolicy = this.iDay + 40; return; }
    let r = this.rnd() * a.reduce((n, q) => n + q[1], 0), oP = a[0][0]; for (const [q, w] of a) if ((r -= w) <= 0) { oP = q; break; }
    const c = this.choose(i => { const o = this.aC[i]; return o.o > .55 && o.I + o.D < .25 && COUNTRIES[i].rcRank < 50; }, i => Math.pow(COUNTRIES[i].rc, .6)); this.iPlans++;
    this.oPlan = { id: oP.id, c, s: this.iDay, d: Math.max(this.iNextPolicy, this.iDay + 14), h: 0 }; this.iNextPolicy = this.oPlan.d; this.news(`${c >= 0 ? COUNTRIES[c].n + ' propone' : 'El consejo estudia'}: ${oP.n.toLowerCase()}`, 2); this.aFx.push({ k: 'plan', c });
  },
  passPlan(oD, q) {
    const oP = POLICIES.find(z => z.id === q.id), iMods = this.aMods.length; this.oPlan = null; this.iNextPolicy = this.iDay + Math.round(oD.policy * (.75 + this.rnd() * .5)); oP.run(this); this.aMods.slice(iMods).forEach(z => { z.pol = 1; });
    this.aPol.push({ id: oP.id, u: this.iDay + Math.max(20, oP.days), s: this.iDay }); this.news(`Consejo mundial: ${oP.n.toLowerCase()}`, 1); this.aFx.push({ k: 'policy', id: oP.id });
  },
  dropPlan(sWhy) { const oP = POLICIES.find(z => z.id === this.oPlan.id); this.oPlan = null; this.oStats.dropped++; this.aware(null, -.08, true); this.iNextPolicy = Math.max(this.iNextPolicy, this.iDay + Math.round(DIFFS[this.sDiff].policy * .9)); this.news(`Se cae el plan «${oP.n}». ${sWhy}`, 2); this.aFx.push({ k: 'dropped' }); },
  // What the announced measure would do to you today, found by applying it to a copy. harm goes from 0 (nothing) to 1 or more.
  planImpact(oP = POLICIES.find(z => z.id === this.oPlan.id), a = this.rates()) {
    const q = Object.create(this); q.aC = this.aC.map(o => ({ ...o })); q.aMods = this.aMods.slice(); q.aFx = []; q.news = () => {}; oP.run(q); q.recalc(); q.tally(); const b = q.rates(), fnR = k => a[k] > 1e-12 ? b[k] / a[k] - 1 : 0; this.iRng = this.iRng | 0; this.recalc(); this.tally();
    const o = { a, b, dCure: q.nCure - this.nCure, dOrder: q.nOrder - this.nOrder, dMeter: q.nMeter - this.nMeter };
    o.harm = Math.max(0, -fnR('grow')) + (this.bCure && this.nCure < 1 ? Math.max(0, fnR('cure')) * .7 : 0) + o.dCure * 4 + (this.nCountries < 140 ? Math.max(0, -fnR('trips')) * .4 : 0) + Math.max(0, fnR('alarm')) * .2 + Math.max(0, o.dOrder) * (.6 + this.S.caos) + (a.grow > 0 ? Math.max(0, b.shot - a.shot + b.fade - a.fade) / a.grow : 0) * .6 + Math.max(0, 1 - b.caos / a.caos) * .3 + (this.T === 'nanobots' ? Math.max(0, o.dMeter) * (this.nMeter > .5 ? 1 : .5) : 0); return o;
  },
  vetoCost() { return Math.round(this.tactic().veto * DIFFS[this.sDiff].cost * (1 + .15 * this.nVetoes) * (this.perk()?.act || 1)); },
  veto() { const n = this.vetoCost(); if (!this.oPlan || this.nPoints < n) return false; this.pts(-n); this.nVetoes++; this.dropPlan('Alguien ha filtrado unas facturas muy feas'); return true; },
  // An action against a country also hits whatever that country is leading.
  strike(id, c) {
    const bHard = ['colapso', 'ciber', 'ridiculo', 'abduccion', 'refugio', 'rayo', 'crisis', 'niebla', 'cosecha'].includes(id);
    if (this.oPlan && this.oPlan.c === c && c >= 0) this.oPlan.h += bHard ? .65 : .35;
    const b = this.aBast?.find(q => q.c === c && q.h > 0); if (b) this.hitBast(b, bHard ? .2 : .13);
  },

  // ---------- Errands ----------
  goalDef(id) { return GOALS.find(q => q.id === id); },
  offerGoals() {
    const a = [], aPool = GOALS.filter(q => (!q.only || q.only.includes(this.T)) && q.id !== this.sLastGoal), aR = REWARDS.filter(q => !q.ok || q.ok(this)); let iGuard = 0;
    const fnPick = aL => { let r = this.rnd() * aL.reduce((n, q) => n + q.w, 0), k = 0; for (; k < aL.length - 1; k++) if ((r -= aL[k].w) <= 0) break; return aL.splice(k, 1)[0]; };
    while (a.length < 3 && aPool.length && iGuard++ < 24) { const q = fnPick(aPool), o = q.make(this); if (!o) continue; if (!aR.length) break; const nK = [1, 1.3, 1.7][o.hard], oR = fnPick(aR); a.push({ id: q.id, ...o, r: oR.id, rk: nK, ...oR.make(this, nK) }); }
    if (a.length < 2) { this.iNextGoal = this.iDay + 15; return false; } this.aPending.push({ t: 'goal', a }); return true;
  },
  takeGoal(o) { if (!o) { this.iNextGoal = this.iDay + Math.round(this.tactic().goal * .6); return; } this.oGoal = { ...o, d: this.iDay + o.days, s0: this.iDay }; this.nGifts = 0; this.sLastGoal = o.id; if (o.id === 'llegar' && this.aimWait() <= 0 && this.iAimC !== o.c) this.setAim(o.c); },
  rewardText(o) { return REWARDS.find(q => q.id === o.r).txt(o); },
  goalVal() { const o = this.oGoal; return o ? clamp(this.goalDef(o.id).val(this, o), 0, o.n) : 0; },
  stepGoals() {
    const o = this.oGoal; if (!o) { if (this.iDay >= this.iNextGoal && !this.aPending.length && this.nCure < 1 && !this.aBast) { this.iNextGoal = this.iDay + this.tactic().goal; this.offerGoals(); } return; }
    const q = this.goalDef(o.id), bOk = q.val(this, o) >= o.n - 1e-9, bEnd = () => { this.oGoal = null; this.iNextGoal = this.iDay + this.tactic().goal; };
    if (bOk) { REWARDS.find(z => z.id === o.r).run(this, o.rk, o); this.oStats.goals++; bEnd(); this.recalc(); this.news(`Encargo cumplido: ${this.rewardText(o)}`, 2); this.aFx.push({ k: 'goal', ok: 1, s: this.rewardText(o) }); }
    else if (this.iDay > o.d || q.fail?.(this, o)) { bEnd(); this.news(`Encargo perdido: ${o.s.charAt(0).toLowerCase() + o.s.slice(1)}`, 1); this.aFx.push({ k: 'goal', ok: 0 }); }
  },

  // ---------- Last stand ----------
  bast(k) { return !!this.aBast?.some(q => q.k === k && q.h > 0); },
  raiseBast() {
    const a = [], fnAlive = i => { const o = this.aC[i]; return Math.max(0, 1 - o.I - o.D); }, fnPick = (fnW, nMin) => { let b = -1, n = 0; for (let i = 0; i < N_COUNTRIES; i++) { if (a.some(q => q.c === i || nMin > .1 && COUNTRIES[q.c].sub === COUNTRIES[i].sub) || fnAlive(i) < nMin || this.aC[i].o < .25) continue; const w = fnW(i) * (a.some(q => COUNTRIES[q.c].reg === COUNTRIES[i].reg) ? .55 : 1); if (w > n) { n = w; b = i; } } return b; };
    for (const [k, fn] of [['lab', i => COUNTRIES[i].rc * fnAlive(i) * this.aC[i].o], ['mil', i => COUNTRIES[i].mil ** 2 * fnAlive(i) * this.aC[i].o], ['ref', i => COUNTRIES[i].popShare ** .6 * fnAlive(i) ** 1.5 * this.aC[i].o]]) { let c = fnPick(fn, .3); if (c < 0) c = fnPick(fn, .08); if (c >= 0) a.push({ k, c, h: 1 }); }
    if (a.length < 3) { this.aBast = []; return; } this.aBast = a; this.iStrike = this.iDay + this.tactic().strike; this.oPlan = null; this.iNextPolicy = this.iDay + 9999; this.oGoal = null;
    a.forEach(q => { const o = this.aC[q.c]; o.o = Math.max(o.o, .85); o.a = 1; o.down = 0; this.fortify(q.c); }); this.aPending.push({ t: 'stand' }); this.news(`Última resistencia: ${a.map(q => COUNTRIES[q.c].n).join(', ')}`, 2); this.aFx.push({ k: 'alert' }, { k: 'shake' });
  },
  hitBast(b, n) { b.h = Math.max(0, b.h - n / this.tactic().hold); if (b.h <= 0) this.fallBast(b); },
  siegeCost() { return Math.round(this.tactic().siege * DIFFS[this.sDiff].cost * (1 + .1 * this.nSieges) * (this.perk()?.act || 1)); },
  siegeWait() { return Math.max(0, this.iSiege - this.iDay); },
  siegeHit(b) { return .24 * this.weigh({ up: BASTIONS[b.k].up }, b.c).m; },
  siege(c) { const b = this.aBast?.find(q => q.c === c && q.h > 0), n = this.siegeCost(); if (!b || this.siegeWait() || this.nPoints < n) return null; this.pts(-n); this.nSieges++; this.iSiege = this.iDay + SIEGE_WAIT; this.aFx.push({ k: 'hit', c }, { k: 'shake' }); this.hitBast(b, this.siegeHit(b)); return b.h > 0 ? `Asedio a ${COUNTRIES[c].n}: aguanta al ${Math.round(b.h * 100)}\u00A0%.` : `Cae ${COUNTRIES[c].n}.`; },
  fallBast(b) {
    const o = this.aC[b.c], n = Math.max(0, 1 - o.I - o.D); this.oStats.bast++; o.o = .04; o.fort = 0; o.air = o.sea = o.land = true; if (THREATS[this.T].oSim.domI) o.I += n * .6; else { o.D += n * .4; o.I += n * .3; } o.R = Math.min(o.R, Math.max(0, 1 - o.I - o.D)); COUNTRIES[b.c].links.forEach(j => this.order(j, -.3)); this.pts(12); this.cure(-.04);
    this.news(`Cae el bastión de ${COUNTRIES[b.c].n}`, 2); this.aFx.push({ k: 'fall', c: b.c }, { k: 'shake' }, { k: 'bast', c: b.c }); this.tally(); if (this.aBast.every(q => q.h <= 0)) { this.bStormed = 1; this.finish(true); }
  },
  // The strongholds still standing hit back at the same time.
  counter() {
    const nK = this.tactic().hit, aOn = this.aBast.filter(q => q.h > 0); this.iStrike = this.iDay + this.tactic().strike;
    this.oStats.strikes++; for (const b of aOn) {
      if (b.k === 'lab') { if (this.nCure < 1) this.cure(.09 * nK); else this.nDeploy = Math.min(1, this.nDeploy + .14 * nK); }
      if (b.k === 'mil') COUNTRIES.map((p, i) => [this.aC[i].I * p.popShare, i]).sort((x, y) => y[0] - x[0]).slice(0, 12).forEach(([, i]) => { const o = this.aC[i], n = o.I * Math.min(.6, .24 * nK); o.I -= n; o.R += n * .7; o.D += n * .3; o.o = Math.min(1, o.o + .15); this.aFx.push({ k: 'purge', c: i }); });
      if (b.k === 'ref') this.aC.forEach(o => { const n = Math.max(0, 1 - o.I - o.D - o.R) * .13 * nK; o.R += n; });
    }
    this.news(`Contraataque: ${aOn.map(b => `${COUNTRIES[b.c].n} ${BASTIONS[b.k].sHit}`).join('; ')}`, 2); this.aFx.push({ k: 'strike', n: aOn.length }, { k: 'shake' });
  },
  stepBast() {
    if (!this.aBast) { if (this.nDom >= this.nTarget * this.tactic().stand && this.nDeploy < .5) this.raiseBast(); return; }
    for (const b of this.aBast) { if (b.h <= 0 || this.bOver) continue; const o = this.aC[b.c]; o.o = Math.max(o.o, .45); this.hitBast(b, .0008 + .0045 * (o.I + o.D) + .0022 * this.nChaos); }
    if (this.bOver) return; if (this.aBast.length && this.iDay >= this.iStrike) this.counter();
    if (this.bast('ref')) for (const o of this.aC) { const n = Math.max(0, 1 - o.I - o.D - o.R); if (n > 0) o.R += n * .0016; }
  },

  // ---------- Last card ----------
  stepLast() {
    if (this.bLast || this.aBast || this.nCure < .78 || this.nCure >= 1 || this.nDom > this.nTarget * .56) return; this.bLast = 1;
    const aPool = LAST.slice(), a = []; while (a.length < 3) a.push(aPool.splice(Math.floor(this.rnd() * aPool.length), 1)[0].id); this.aPending.push({ t: 'last', a });
  },
  stepTactics(oD, nDom0, nI0) {
    this.nPace = (this.nPace || 0) * .95 + (this.nDom - nDom0) * .05; this.nPaceI = (this.nPaceI || 0) * .95 + (this.nInf + this.nDead - nI0) * .05;
    this.stepBast(); if (this.bOver) return; this.stepLast(); this.stepGoals();
    // No way back: offer to end it instead of making the player watch.
    if (!this.bAsked && this.nCure >= 1 && this.nDeploy > .5 && this.iDay > (this.iCureDay || 0) + 45 && this.nInf + this.nDead < this.nTarget * .85 && this.nInf < (this.aHist[this.aHist.length - 9]?.[1] ?? 0) && !this.aBast?.length) { this.bAsked = 1; this.aPending.push({ t: 'quit' }); }
  }
});
