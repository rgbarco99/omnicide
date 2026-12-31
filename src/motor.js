// Simulation engine. No DOM here: the same code runs in the browser and in the balance bots.
const clamp = (n, nMin, nMax) => n < nMin ? nMin : n > nMax ? nMax : n;

const COUNTRIES = RAW_COUNTRIES.map(a => ({
  id: a[0], n: a[1], pop: a[2], gdp: a[3], rich: a[4], health: a[5], hdi: a[6], temp: a[7], arid: a[8], lat: a[9], dens: a[10], age: a[11],
  reg: a[12], sub: a[13], nuke: a[14], cx: a[15], cy: a[16], size: a[17], capX: a[18], capY: a[19], sea: a[20], rings: a[21], dots: a[22], links: []
}));
const COUNTRY_INDEX = Object.fromEntries(COUNTRIES.map((o, i) => [o.id, i]));
const N_COUNTRIES = COUNTRIES.length;
const WORLD_POP = COUNTRIES.reduce((n, o) => n + o.pop, 0);
LAND_LINKS.forEach(([i, j]) => { COUNTRIES[i].links.push(j); COUNTRIES[j].links.push(i); });
{
  const nGdp = COUNTRIES.reduce((n, o) => n + o.gdp, 0);
  COUNTRIES.forEach(o => { o.rcRaw = Math.pow(o.gdp, .8) * (.25 + .75 * o.health); o.hub = 0; o.port = 0; o.gdpShare = o.gdp / nGdp; o.popShare = o.pop / WORLD_POP; });
  const nRc = COUNTRIES.reduce((n, o) => n + o.rcRaw, 0);
  AIR_LINKS.forEach(([i, j, w]) => { COUNTRIES[i].hub += w; COUNTRIES[j].hub += w; });
  SEA_LINKS.forEach(([i, j, w]) => { COUNTRIES[i].port += w; COUNTRIES[j].port += w; });
  COUNTRIES.forEach(o => {
    o.rc = o.rcRaw / nRc;
    o.densN = clamp(Math.log10(Math.max(1, o.dens)) / 2.8, 0, 1);
    // Rough, abstract defence index: economy, manpower and nuclear arsenal.
    o.mil = clamp(Math.log10(1 + o.gdp) / 4.4 * .75 + Math.log10(1 + o.pop / 1e6) / 3.2 * .25 + o.nuke * .12, .08, 1.1);
    o.remote = o.links.length === 0;
  });
  const fnRank = sKey => COUNTRIES.map((o, i) => [o[sKey], i]).sort((a, b) => b[0] - a[0]).forEach(([, i], k) => { COUNTRIES[i][sKey + 'Rank'] = k + 1; });
  ['rc', 'hub', 'port', 'pop', 'mil'].forEach(fnRank);
}

const STAT_KEYS = ['con', 'aire', 'mar', 'tier', 'calor', 'frio', 'arido', 'rico', 'pobre', 'urb', 'rur', 'inv', 'ver', 'hum', 'grav', 'let', 'sig', 'fren', 'caos', 'adn', 'def', 'dur', 'cap', 'muro', 'viento', 'red', 'atb', 'atbUp', 'drift', 'err', 'volver', 'viejo', 'joven', 'mil', 'res'];
// Base branches a, b and c: rows of 3, 3, 3, 2 and 1. Ids 9 to 11 were added later, so rows are not in id order.
const ROW_OF = [0, 0, 0, 1, 1, 1, 2, 2, 4, 2, 3, 3];
const ROWS = [[0, 1, 2], [3, 4, 5], [6, 9, 7], [10, 11], [8]];
const ROW_COST = [7, 12, 18, 25, 34];
const N_BASE = 12;
const LINK_ROW2 = [[[0], [1], [2]], [[0, 1], [1], [2]], [[0], [0, 1], [2]], [[0], [1, 2], [2]], [[0], [1], [1, 2]], [[0, 1], [1], [1, 2]], [[1], [0, 1], [2]], [[0], [1, 2], [1]]];
const LINK_ROW3 = [[[3, 4], [4], [4, 5]], [[3], [3, 4], [5]], [[3, 4], [4, 5], [5]], [[3], [4], [5]], [[4], [3, 5], [4, 5]], [[3, 4], [5], [4]]]; // 6, 9, 7
const LINK_ROW4 = [[[6, 9], [9, 7]], [[6], [7]], [[6, 9], [7]], [[6], [9, 7]], [[9], [7, 9]]]; // 10, 11
const LINK_ROW5 = [[10, 11], [10], [11], [10, 11]]; // 8
// Specialisations d, e and f: only one per game. Fixed shape: 0 opens 1 and 2, either opens 3, and 3 opens 4.
const SPEC_LINKS = [[], [0], [0], [1, 2], [3]];
const SPEC_COST = [9, 12, 12, 18, 28];
const SPEC_NEED = 3;
// Load: every upgrade weighs. Past the limit the threat becomes clumsy, so building is choosing.
const LOAD_ROW = [1, 1.5, 2, 2.5, 3];
const LOAD_SPEC = [1, 1, 1, 1.5, 2];
// The more of the world you hold, the more you can carry: +GROW_LOAD at each of these marks.
const GROW_LOAD = 3;
const GROWTH = [['nCountries', 12], ['nCountries', 35], ['nCountries', 75], ['nCountries', 130], ['nDom', .25]];
// Second level: 1 doubles down on power, 2 makes the upgrade light and discreet.
const LEVELS = { 1: { good: 2, bad: 1.6, load: 1 }, 2: { good: 1.25, bad: .4, load: -.5 } };
const SABOTAGE = { sId: 'sabotaje', sIcon: 'unlit-bomb', sName: 'Sabotear obra', sDesc: 'Destruye buena parte de lo construido en un proyecto especial. Rinde más con sigilo, caos o frenos.', nCost: 9, iCd: 24, sTarget: 'proj', oFit: { up: 'sig caos fren' } };
// Scale at which each stat counts as "a lot" when judging whether an option suits the build.
const FIT_NORM = { con: 2.2, aire: 1.6, mar: 1.6, tier: 1.4, sig: .6, grav: .9, let: .03, caos: 1.1, fren: 1, dur: 1.1, def: 1.2, urb: .9, rur: .9, adn: .5, red: 1.2, viento: 2, cap: .6, atb: 1, muro: .8, rico: .7, hum: .9, inv: .8, ver: .5, calor: .8, frio: .8, arido: .8, drift: .8, volver: .8, viejo: .8, joven: .6, pobre: .6 };
// Worth of each kind of effect (x100 of a win) by phase: undetected, just found, response under way, response advanced.
// Measured with tools/value.mjs by branching thousands of simulated games.
const VALUE = { pts: [4, 4, 2.6, .9], con: [.6, 3, 1.2, .5], nicho: [1.2, 3, 2, .7], via: [1.4, 1, .3, .1], fort: [1.5, 3, 3, 2], fren: [1.2, 3, 4.6, 2.8], cure: [0, .3, 3.8, 2.2], calm: [.8, 6, 3.2, .9], scare: [.6, 3.8, 3, .8], order: [1.2, 4, 2.9, 1.9], lab: [.3, 1.4, 2.2, .9], seed: [4.5, 2.2, 1.6, .5], sig: [2, 3.5, 1, .3], let: [-4, -1.5, .5, 2.5] };
const TARGET_K = { idea: .93, ia: .97, alien: .95, hongo: .98 };

class Game {
  constructor(o) {
    Object.assign(this, { v: 2, T: o.sThreat, sDiff: o.sDiff, iSeed: o.iSeed >>> 0, sName: o.sName || THREATS[o.sThreat].aDefaultNames[0], sPerk: o.sPerk, aConds: o.aConds || [], sDaily: o.sDaily || null, mSeen: o.mSeen || {} });
    this.iRng = this.iSeed; this.iDay = 0; this.iStart = o.iStart ?? Game.startDay(this.iSeed); this.iOrigin = o.iOrigin;
    this.nPoints = 16; this.nSpent = 0; this.nCure = 0; this.bCure = false; this.nDeploy = 0; this.bDetected = false; this.iDetect = 0; this.iAlert = 0; this.nAware = 0;
    this.aOwned = []; this.mLvl = {}; this.aSynOn = []; this.aCards = []; this.mFlag = {}; this.oPerm = {}; this.aMods = []; this.aPol = []; this.aNews = []; this.aHist = []; this.aFx = []; this.aPicks = []; this.aTrips = []; this.aPending = [];
    this.mUse = {}; this.mCd = {}; this.aUsedEv = []; this.mMile = {}; this.nMeter = this.T === 'idea' ? .5 : 0; this.nHypeBoost = 0; this.iDiscount = 0; this.ark = 0; this.nReserve = this.T === 'alien' ? 1 : 0; this.nShipClock = 0; this.iWind = 0; this.iWindEnd = 0; this.nAtb = 0;
    this.nInf = 0; this.nDead = 0; this.nDom = 0; this.nCountries = 0; this.iPickId = 1; this.bOver = false; this.bWon = false; this.oStats = { stealthPop: 0, purges: 0, picks: 0, fallen: 0, muts: 0, peak: 0, net: 0, ships: 0, proj: 0, over: 0 }; this.aLater = []; this.aProj = []; this.aProjUsed = []; this.iNextProj = 0; this.aCal = []; this.initTactics();
    const oD = DIFFS[this.sDiff]; this.nTarget = oD.target * (TARGET_K[this.T] || 1);
    const aGov = Object.keys(GOVS), nW = aGov.reduce((n, k) => n + GOVS[k].w, 0);
    this.aC = COUNTRIES.map(p => { let r = this.rnd() * nW, k = 0; while ((r -= GOVS[aGov[k]].w) > 0) k++; return { I: 0, D: 0, R: 0, a: 0, o: 1, air: true, sea: true, land: true, lock: 0, gov: aGov[k], cl: 0, ships: 0, fort: 0, was: 0, down: 0, spore: 0, ripe: 0, t0: -1 }; });
    this.shuffleTree();
    this.iNextEvent = Math.round(oD.event * (.7 + this.rnd() * .5) * this.evRate()); this.iNextPolicy = 0;
    if (this.cond('granmundial')) { this.iCup = 110 + Math.floor(this.rnd() * 160); }
    this.recalc(); this.newWind();
    this.seed(this.iOrigin, Math.max(3e-5, 900 / COUNTRIES[this.iOrigin].pop), true);
    if (this.T === 'alien') { this.aC[this.iOrigin].ships = 3; this.seed(this.iOrigin, 2e-3, true); }
    if (this.T === 'zombies') this.seed(this.iOrigin, 3e-5, true);
    const oP = this.perk(); if (oP?.run) oP.run(this);
    this.aConds.forEach(id => CONDITIONS.find(q => q.id === id)?.run?.(this));
    this.recalc(); this.tally();
    this.aNews = []; this.aFx = [];
    this.news(`Un caso raro en ${COUNTRIES[this.iOrigin].n}. Nadie le da importancia`, 0);
  }

  // ---------- Randomness and dates ----------
  static hash(iSeed) { let t = (iSeed + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  static startDay(iSeed) { return Math.floor(Game.hash(iSeed ^ 0x51ED) * 365); }
  static revive(o) { const g = Object.assign(Object.create(Game.prototype), { aLater: [], aProj: [], aProjUsed: [], iNextProj: 0, mLvl: {} }, o); g.patchTree(); g.oStats = { muts: 0, peak: g.nCure, net: 0, ships: 0, proj: 0, over: 0, ...g.oStats }; g.initTactics(); g.aFx = []; g.recalc(); g.tally(); return g; }
  rnd() { this.iRng = (this.iRng + 0x6D2B79F5) | 0; let t = this.iRng; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  date(iDay = this.iDay) { return new Date(Date.UTC(2027, 0, 1 + this.iStart + iDay)); }
  doy() { return (this.iStart + this.iDay) % 365; }
  season(s) { const m = this.date().getUTCMonth(); return s === 'jja' ? m >= 5 && m <= 7 : m === 11 || m <= 1; }
  cond(id) { return this.aConds.includes(id); }
  condK(sKey) { return this.aConds.reduce((n, id) => n * (CONDITIONS.find(q => q.id === id)?.[sKey] ?? 1), 1); }
  perk() { return PERKS.find(q => q.id === this.sPerk); }
  evRate() { return this.condK('events') * (this.perk()?.events || 1); }

  shuffleTree() {
    this.mCostK = {}; this.mLinks = {}; const aIds = [], fnPick = a => a[Math.floor(this.rnd() * a.length)];
    for (const b of 'abc') {
      const r2 = fnPick(LINK_ROW2), r3 = fnPick(LINK_ROW3), r4 = fnPick(LINK_ROW4), r5 = fnPick(LINK_ROW5), aL = [[], [], [], ...r2, r3[0], r3[2], r5, r3[1], ...r4];
      for (let i = 0; i < N_BASE; i++) { const s = b + i; aIds.push(s); this.mCostK[s] = .88 + this.rnd() * .26; this.mLinks[s] = aL[i].map(k => b + k); }
    }
    this.patchTree();
    const fnTake = (k, fn) => { const a = []; let iGuard = 0; while (a.length < k && iGuard++ < 200) { const s = fnPick(aIds); if (!a.includes(s) && fn(s)) a.push(s); } return a; };
    this.aHot = fnTake(4, () => true);
    this.aWild = fnTake(3, s => !this.aHot.includes(s));
    this.mWild = {}; const aSide = [{ grav: .08 }, { con: -.12 }, { caos: -.12 }, { sig: -.1 }, { fren: -.12 }, { adn: -.1 }];
    this.aWild.forEach(s => { this.mWild[s] = fnPick(aSide); });
  }
  // Links of the specialisations, plus the newer upgrades for games saved before they existed.
  patchTree() {
    for (const b of 'def') SPEC_LINKS.forEach((a, i) => { this.mLinks[b + i] = a.map(k => b + k); });
    for (const b of 'abc') for (const [i, a] of [[9, [4]], [10, [6, 9]], [11, [7, 9]]]) if (!this.mLinks[b + i]) this.mLinks[b + i] = a.map(k => b + k);
  }

  // ---------- Helpers used by events, cards and abilities ----------
  choose(fnFilter, fnWeight = () => 1) { let n = 0; const a = []; for (let i = 0; i < N_COUNTRIES; i++) if (fnFilter(i)) { const w = Math.max(0, fnWeight(i)); if (w > 0) { a.push([i, w]); n += w; } } if (!a.length) return -1; let r = this.rnd() * n; for (const [i, w] of a) if ((r -= w) <= 0) return i; return a[a.length - 1][0]; }
  topResearch() { let b = 0, m = -1; for (let i = 0; i < N_COUNTRIES; i++) { const n = this.research(i); if (n > m) { m = n; b = i; } } return m > 0 ? b : this.choose(() => true, i => COUNTRIES[i].rc); }
  mod(sKey, nVal, iDays, oScope = {}) { this.aMods.push({ k: sKey, v: nVal, u: this.iDay + iDays, ...oScope }); this.recalc(); }
  perm(oEff) { for (const k in oEff) this.oPerm[k] = (this.oPerm[k] || 0) + oEff[k]; this.recalc(); }
  pts(n) { this.nPoints = Math.max(0, this.nPoints + n); }
  cure(n) { if (this.nCure >= 1) { this.nDeploy = clamp(this.nDeploy + n, 0, 1); return; } if (n > 0 || this.nCure > 0) this.nCure = clamp(this.nCure + n, 0, .999); if (n > 0) this.bCure = true; }
  aware(c, n, bScale) { const fn = o => { o.a = clamp(bScale ? o.a * (1 + n) : o.a + n, 0, 1); }; if (c === null) { this.aC.forEach(o => { if (o.a > .02 || n < 0) fn(o); else if (this.bDetected) o.a = clamp(o.a + n * .5, 0, 1); }); } else if (c >= 0) fn(this.aC[c]); }
  order(c, n) { if (c >= 0) this.aC[c].o = clamp(this.aC[c].o + n, 0, 1); }
  orderAll(n, fnFilter = () => true) { this.aC.forEach((o, i) => { if (fnFilter(i)) o.o = clamp(o.o + n * (.7 + this.rnd() * .6), 0, 1); }); }
  seed(c, nFrac, bQuiet) {
    if (c < 0) return; const o = this.aC[c], p = COUNTRIES[c], n = Math.max(nFrac, 25 / p.pop);
    const nRoom = Math.max(0, 1 - o.I - o.D - o.R); if (nRoom <= 0) return;
    if (o.I <= 0 && !o.was) { o.was = 1; o.t0 = this.iDay; this.nCountries++; if (!bQuiet || this.iDay > 0) { this.pts((.75 + 1.5 * Math.pow(p.popShare, .35) + .5 * p.rich) * DIFFS[this.sDiff].inc * (1 + this.S.adn * .5)); this.aFx.push({ k: 'new', c }); if (c === this.iAimC) this.aimDone(c); if (this.rule('cadena') && this.iDay > 1 && this.rnd() < .8 * this.rule('cadena')) { const j = this.choose(k => p.links.includes(k) && this.aC[k].I <= 0, k => COUNTRIES[k].pop ** .3 * this.aEnv[k]); if (j >= 0) this.trip(c, j, 'land', 3e-4); } if (this.nCountries < 9 || p.popRank < 25) this.news(`${THREATS[this.T].sInf} en ${p.n}`, 1); } }
    o.I += Math.min(nRoom, n);
  }
  kill(c, n) { const o = this.aC[c], k = Math.min(n, 1 - o.D), nI = Math.min(k, o.I), nFree = Math.max(0, 1 - o.I - o.D - o.R); o.I -= nI; o.R = Math.max(0, o.R - Math.max(0, k - nI - nFree)); o.D += k; }
  shrink(n) { this.aC.forEach(o => { o.I *= 1 - n; }); }
  nuke(c, n) { const o = this.aC[c]; const nAlive = 1 - o.D; o.D += nAlive * n; o.I *= .25; o.R *= .5; o.o = Math.min(o.o, .05); this.aFx.push({ k: 'nuke', c }); this.news(`Detonación nuclear en ${COUNTRIES[c].n}`, 2); }
  fortify(c) { const o = this.aC[c]; o.fort = 1; o.air = o.sea = o.land = false; o.cl = this.iDay; this.aFx.push({ k: 'close', c }); }
  reopen(k, iDays) { const a = this.aC.map((o, i) => i).filter(i => { const o = this.aC[i]; return !(o.air && o.sea && o.land); }).sort((x, y) => (this.aC[x].I > 0) - (this.aC[y].I > 0)); a.slice(0, k).forEach(i => { const o = this.aC[i]; o.air = o.sea = o.land = true; o.fort = 0; o.hold = this.iDay + iDays; }); }
  closedCount() { return this.aC.reduce((n, o) => n + (!o.air || !o.land ? 1 : 0), 0); }
  freeUpgrade() { const a = this.available('abc' + this.spec()); if (!a.length) return ''; const s = a[Math.floor(this.rnd() * a.length)]; this.gain(s); this.nGifts++; return `Mejora gratis: ${this.up(s).sName}.`; }
  news(s, l = 0) { this.aNews.push({ d: this.iDay, s, l }); if (this.aNews.length > 60) this.aNews.shift(); }

  // ---------- Upgrades ----------
  spec() { return this.aOwned.find(s => s > 'd')?.[0] || ''; } // letter of the chosen specialisation
  specOf(b) { return THREATS[this.T].aSpecs['def'.indexOf(b)]; }
  branch(b) { return b < 'd' ? THREATS[this.T].aBranches['abc'.indexOf(b)] : this.specOf(b); }
  up(s) { return this.branch(s[0]).aUp[+s.slice(1)]; }
  has(s) { return this.aOwned.includes(s); }
  nBase() { return this.aOwned.filter(s => s < 'd').length; }
  unlocked(s) { if (s >= 'd') { const b = this.spec(); if (b ? b !== s[0] : this.nBase() < SPEC_NEED) return false; } const a = this.mLinks[s]; return !a.length || a.some(k => this.has(k)); }
  available(sBranches = 'abcdef') { const a = []; for (const b of sBranches) for (let i = 0, n = b < 'd' ? N_BASE : 5; i < n; i++) if (!this.has(b + i) && this.unlocked(b + i)) a.push(b + i); return a; }
  row(s) { return s < 'd' ? ROW_OF[+s.slice(1)] : +s[1]; }
  costK(nMore = 0) { return DIFFS[this.sDiff].cost * (1 + .036 * (this.aOwned.length + nMore + Object.keys(this.mLvl).length * .6)) * (this.perk()?.cost || 1) * (this.iDiscount > nMore ? .5 : 1); }
  cost(s, nMore = 0) { return Math.max(2, Math.round((s < 'd' ? ROW_COST : SPEC_COST)[this.row(s)] * (this.mCostK[s] || 1) * this.costK(nMore) * (this.aHot.includes(s) ? .55 : 1))); }
  lvlCost(s) { return Math.max(3, Math.round((3 + (s < 'd' ? ROW_COST : SPEC_COST)[this.row(s)] * .5) * this.costK())); }
  // Cheapest way to reach a locked upgrade: the list of purchases in order and what they cost together.
  path(s) {
    const fnGo = q => { if (this.has(q)) return []; const a = this.mLinks[q]; if (!a.length) return [q]; const aBest = a.map(fnGo).map(z => [z.reduce((n, k) => n + this.cost(k), 0), z]).sort((x, y) => x[0] - y[0])[0][1]; return [...aBest, q]; };
    const a = fnGo(s); return { a, n: a.reduce((n, k, i) => n + this.cost(k, i), 0) };
  }
  effOf(s, iLvl = this.mLvl[s] || 0) {
    const o = this.up(s).oEff, k = this.aHot.includes(s) ? 1.25 : this.aWild.includes(s) ? 1.8 : 1, r = {}; for (const q in o) r[q] = q === 'rev' ? o[q] : o[q] * k;
    if (this.aWild.includes(s)) for (const q in this.mWild[s]) r[q] = (r[q] || 0) + this.mWild[s][q];
    if (iLvl) for (const q in r) if (q !== 'rev') r[q] *= (q === 'grav' || q === 'err' ? r[q] > 0 : r[q] < 0) ? LEVELS[iLvl].bad : LEVELS[iLvl].good; return r;
  }
  weight(s, iLvl = this.mLvl[s] || 0) { const n = (s < 'd' ? LOAD_ROW : LOAD_SPEC)[this.row(s)], q = LEVELS[iLvl]; return !q ? n : q.load > 0 ? n + q.load : n * (1 + q.load); }
  load(aIds = this.aOwned) { const n = aIds.reduce((q, s) => q + this.weight(s), 0), k = this.aSynOn.filter(i => !isBadSyn(THREATS[this.T].aSyn[i])).length; return Math.max(0, n - Math.min(6, k)); }
  loadMax() { return DIFFS[this.sDiff].load + (this.mFlag.espalda ? 4 : 0) + (this.nLoadUp || 0) + GROW_LOAD * GROWTH.filter(([k, n]) => this[k] >= n).length; }
  nextLoad() { return GROWTH.find(([k, n]) => this[k] < n); }
  over() { return Math.max(0, this.load() - this.loadMax()); }
  rule(sFlag) { return this.oRule && this.oRule.f === sFlag ? this.oRule.k : 0; }
  // Name of the owned upgrade that contributes most to a stat.
  src(k) { let n = .001, s = ''; this.aOwned.forEach(q => { const v = this.effOf(q)[k] || 0; if (v > n) { n = v; s = this.up(q).sName; } }); return s; }
  // How well an option suits the current build: multiplier, verdict and the reason to show.
  weigh(oFit, c) {
    const f = oFit || {}, S = this.S, fnShare = k => clamp((S[k] || 0) / FIT_NORM[k], 0, 1), fnTop = s => (s || '').split(' ').filter(Boolean).map(k => [fnShare(k), k]).sort((x, y) => y[0] - x[0]); let m = 1, sLock = '', sUp = '', sDown = '', sNone = '';
    if (f.need) { if (typeof f.need === 'string') { if (!this.has(f.need)) sLock = `necesitas ${this.up(f.need).sName}`; } else if ((S[f.need[0]] || 0) < f.need[1]) sLock = `necesitas ${f.need[2]}`; }
    const aUp = fnTop(f.up), aDn = fnTop(f.down);
    if (aUp.length) { const n = Math.min(1, aUp[0][0] + (aUp[1] ? aUp[1][0] * .35 : 0)); m = .65 + n * 1.35; const sWho = this.src(aUp[0][1]) || 'tu rasgo'; if (m >= 1.05) sUp = `${sWho} lo refuerza un ${Math.round((m - 1) * 100)}\u00A0%`; else sNone = n < .12 ? 'no tienes nada que lo refuerce' : `${sWho} ayuda poco`; }
    if (aDn.length && aDn[0][0] > .15) { const n = aDn[0][0]; m *= 1 - n * .45; sDown = `${this.src(aDn[0][1]) || 'tu forma de jugar'} lo debilita un ${Math.round(n * 45)}\u00A0%`; if (m < 1.05) sUp = ''; }
    const aCtx = f.ctx ? f.ctx(this, c) : null; return { m, k: sLock ? 'lock' : '', why: sLock, sUp, sDown, sNone, aCtx };
  }
  later(id, iDays, c) { this.aLater.push({ id, d: this.iDay + iDays, c }); }
  // Regional versions: the country, its neighbours and, more softly, its whole subregion.
  zone(c) { const p = COUNTRIES[c]; if (!p) return []; return COUNTRIES.map((q, i) => i === c ? [i, 1] : p.links.includes(i) ? [i, 1] : q.sub === p.sub ? [i, .75] : null).filter(Boolean); }
  area(k, n, iDays, c) { this.zone(c).forEach(([i, w]) => this.aMods.push({ k, v: n * w, u: this.iDay + iDays, c: i })); this.recalc(); }
  // A busier route also means more contagion around it.
  via(k, n, iDays) { this.mod(k, n * 1.5, iDays); this.mod('con', n * .4, iDays); }
  areaOrder(c, n) { this.zone(c).forEach(([i, w]) => this.order(i, n * w)); }
  phase() { return !this.bDetected ? 0 : this.nCure < .02 ? 1 : this.nCure < .5 ? 2 : 3; }
  // What an option would do right now, found by running it on a recording copy. Returns value and visible effects.
  probe(fn, c, m) {
    const iPh = this.phase(), V = (k, n, u) => (VALUE[k] ? VALUE[k][iPh] : 1) * n / u; let nVal = 0; const R = {}, W = {}, N = 5; const fnAdd = (k, n, v) => { R[k] = (R[k] || 0) + n / N; W[k] = (W[k] || 0) + v / N; nVal += v / N; };
    for (let t = 0; t < N; t++) {
      const q = Object.create(this); q.iRng = (this.iRng + t * 7717 + 1) | 0; q.aC = this.aC.map(o => ({ ...o })); q.mFlag = { ...this.mFlag }; q.aMods = this.aMods.slice(); q.aPol = this.aPol.slice(); const aA0 = this.nMeter, aGov = this.aC[c]?.gov;
      const fnMod = (k, n, d, w) => { const D = Math.min(d, 220); if (k === 'fren') fnAdd('fren', n * w, V('fren', n * D * w, 36)); else if (k === 'sig') fnAdd('sig', n * w, V('sig', n * D * w, 25)); else if (k === 'let') fnAdd('let', n * w, V('let', n * D * w, .8)); else if (['res', 'mil'].includes(k)) fnAdd(k, n * w, 0); else fnAdd('con', n * w, V(['aire', 'mar', 'tier', 'viento'].includes(k) ? 'via' : k === 'con' ? 'con' : ['def', 'dur', 'atb', 'red', 'caos', 'volver', 'cap'].includes(k) ? 'fort' : 'nicho', n * D * w, k === 'viento' ? 120 : 45)); };
      q.mod = (k, n, d, o = {}) => { if (o.c === undefined) fnMod(k, n, d, 1); else { const p = COUNTRIES[o.c]; if (k === 'res') { const nS = this.nRes > 0 ? this.research(o.c) / this.nRes : p.rc; fnAdd('lab', n, V('lab', -n * d * nS, 13)); } else if (k === 'mil') fnAdd('mil', n, THREATS[this.T].oSim.milKill ? -n * d / 40 * p.mil * (.4 + p.popShare * 12) : 0); else fnAdd('zona', n, V('con', n * d * Math.min(1, p.popShare * 2.2), 28)); } };
      q.via = (k, n, d) => { fnMod(k, n * 1.5, d, 1); fnMod('con', n * .4, d, 1); };
      q.area = (k, n, d, i) => { let w = 0; this.zone(i).forEach(([j, a]) => { const o = this.aC[j]; w += COUNTRIES[j].popShare * a * Math.max(0, 1 - o.I - o.D - o.R) * (o.I > 1e-6 ? 1 : .4); }); fnAdd('zona', n, V('con', n * d * Math.min(1, w * 2.4), 22)); };
      q.perm = e => { for (const k in e) { const n = e[k]; if (k === 'err') fnAdd('err', n, -n * 9); else if (k === 'grav') fnAdd('grav', n, -n * [30, 22, 10, 2][iPh]); else if (k === 'atbUp') fnAdd('atb', n, (1 - this.resist()) * n * 9); else if (k === 'cap') fnAdd('cap', n, n * (this.nDom > .3 ? 40 : 15)); else fnMod(k, n, k === 'let' ? 200 : 200, 1); } };
      q.pts = n => fnAdd('pts', n, V('pts', n, 10)); q.cure = n => { if (this.nCure >= 1 || (n < 0 && this.nCure <= 0)) return; const k = n < 0 ? Math.max(n, -this.nCure) : n; fnAdd('cure', k, V('cure', -k, .05)); };
      q.aware = (i, n, bS) => { const nK = i === null ? 1 : COUNTRIES[i].popShare + COUNTRIES[i].rc; let d = bS ? this.nAware * n : n; if (i === null) d = n < 0 ? -Math.min(-d, this.nAware) : Math.min(d, 1 - this.nAware); fnAdd(i === null ? 'alert' : 'alert1', i === null ? n : n, d < 0 ? V('calm', -d * nK, .12) : -V('scare', d * nK, .1)); };
      const fnOrd = (i, n) => { const o = this.aC[i], d = n < 0 ? -Math.min(-n, o.o) : Math.min(n, 1 - o.o); return -d * (COUNTRIES[i].popShare + COUNTRIES[i].rc) / 2; };
      q.order = (i, n) => { if (i >= 0) fnAdd('order1', n, V('order', fnOrd(i, n), .1)); }; q.areaOrder = (i, n) => { let w = 0; this.zone(i).forEach(([j, a]) => { w += fnOrd(j, n * a); }); fnAdd('zorder', n, V('order', w, .1)); };
      q.orderAll = (n, fnF = () => true) => { let w = 0; this.aC.forEach((o, i) => { if (fnF(i)) w += fnOrd(i, n); }); fnAdd('order', n * Math.min(1, Math.abs(w / n)), V('order', w, .1)); };
      q.seed = (i, n) => { if (i < 0) return; const o = q.aC[i], p = COUNTRIES[i], bNew = this.aC[i].I <= 0; o.I += n; fnAdd('seed', 1, V('seed', bNew ? (p.remote || !this.aC[i].air ? 1.5 : 1) * (.55 + Math.min(1.4, p.popShare * 14 + p.rich * .4)) : Math.min(.35, n * 14) * Math.max(0, 1 - this.aC[i].I - this.aC[i].D), 5)); };
      q.kill = (i, n) => fnAdd('kill', n, n * COUNTRIES[i].popShare * 70); q.nuke = (i, n) => { const o = this.aC[i], p = COUNTRIES[i]; fnAdd('nuke', 1, (n * (1 - o.D) * 95 - (THREATS[this.T].oSim.domI ? o.I * .75 * 110 : o.I * .75 * 45)) * p.popShare); }; q.shrink = n => fnAdd('lose', n, -n * 20 * (.3 + this.nInf)); q.reopen = k => fnAdd('open', Math.min(k, this.closedCount()), Math.min(k, this.closedCount()) * (this.nCountries > 150 ? .03 : .1)); q.fortify = () => {};
      q.later = () => {}; q.news = () => {}; q.recalc = () => {}; q.detect = () => fnAdd('alert', .15, -9); q.freeUpgrade = () => { fnAdd('gift', 1, 5.5); return ''; };
      const a0 = [this.nReserve, this.nHypeBoost, this.iNextPolicy, this.ark, this.aPol.length], nP0 = this.nPoints; let I0 = 0; try { fn(q, c, m); } catch (e) { /* an option that cannot be probed is shown without estimate */ }
      const dM = q.nMeter - aA0; if (Math.abs(dM) > .001) { if (this.T === 'bacteria') fnAdd('atb', dM, Math.min(dM, 1 - aA0) * (this.nAtb > this.resist() ? 32 : this.resist() > .9 ? 3 : 14)); else if (this.T === 'nanobots') fnAdd('err', dM, -dM * (aA0 > .5 ? 14 : 6)); else if (this.T === 'idea') fnAdd('hype', dM, dM * 9); else if (this.T === 'virus') fnAdd('drift', dM, dM * 7); }
      if (q.nReserve !== a0[0]) fnAdd('ship', q.nReserve - a0[0], (q.nReserve - a0[0]) * 2.6); if (q.nHypeBoost !== a0[1]) fnAdd('hype', q.nHypeBoost - a0[1], (q.nHypeBoost - a0[1]) * 9); if (q.iNextPolicy !== a0[2]) { const d = Math.max(0, q.iNextPolicy - Math.max(this.iDay, a0[2])); fnAdd('council', d, d / 30); } if (q.ark !== a0[3]) fnAdd('ark', 1, -[0, 2, 4, 5][iPh]); if (q.aPol.length < a0[4]) fnAdd('repeal', 1, 2.5 * a0[4]);
      if (c >= 0 && q.aC[c] && q.aC[c].gov !== aGov) fnAdd('gov', 1, COUNTRIES[c].rc * 34 * (iPh === 3 ? .4 : 1)); let dI = 0; if (c >= 0 && q.aC[c] && !R.seed) dI = q.aC[c].I - this.aC[c].I; if (dI < -.005) fnAdd('lose', -dI, dI * COUNTRIES[c].popShare * 90); let nUp = 0; if (R.seed === undefined) q.aC.forEach((o, i) => { if (i !== c && o.I > this.aC[i].I + 1e-6) nUp += (o.I - this.aC[i].I) * COUNTRIES[i].popShare; }); if (nUp > 0) fnAdd('back', nUp, nUp * 120);
    }
    return { v: nVal, R, W };
  }
  // Verdict for each option of an event: honest because it comes from what the option does, not from a label.
  assess(id, c) {
    const a = EVENTS.find(q => q.id === id).o.map(o => { const w = this.weigh(o.oFit, c), q = this.probe(o.fn, c, w.m); return { ...w, ...q }; }), nBest = Math.max(...a.filter(q => q.k !== 'lock').map(q => q.v));
    a.forEach(q => {
      if (q.k === 'lock') return; q.k = q.v >= 2 && q.v >= nBest - .8 ? 'good' : q.v < .4 || q.v < nBest - 3.2 ? 'bad' : ''; const cPos = q.aCtx && q.aCtx[0] > 0 ? q.aCtx[1] : '', cNeg = q.aCtx && q.aCtx[0] < 0 ? q.aCtx[1] : '';
      const [sW, nW] = Object.entries(q.W).sort((x, y) => x[1] - y[1])[0] || ['', 0], sBad = nW < -1 ? ({ cure: 'la respuesta avanzaría', alert: 'subiría demasiado la alerta', alert1: 'subiría la alerta', lose: 'perderías terreno', let: 'matarías a tus portadores antes de tiempo', con: 'frenarías tu contagio', err: 'dispararías el error de copia', fren: 'acelerarías la respuesta', sig: 'perderías sigilo', nuke: 'perderías más de lo que ganas', ark: 'seguirían investigando hasta el final' })[sW] : '';
      if (q.k === 'good') q.why = q.sUp || cPos || 'es lo que más mueve la partida ahora mismo'; else if (q.k === 'bad') q.why = cNeg || sBad || q.sDown || (q.v < .4 ? 'ahora apenas cambiaría nada' : 'la otra opción te rinde bastante más'); else q.why = q.sDown || cNeg || q.sUp || cPos || q.sNone;
    }); return a;
  }
  buy(s) { const n = this.cost(s); if (this.has(s) || !this.unlocked(s) || this.nPoints < n) return null; this.nPoints -= n; this.nSpent += n; if (this.iDiscount > 0) this.iDiscount--; return this.gain(s); }
  level(s, iLvl) { const n = this.lvlCost(s); if (!this.has(s) || this.mLvl[s] || this.nPoints < n) return false; this.nPoints -= n; this.nSpent += n; if (this.iDiscount > 0) this.iDiscount--; this.mLvl[s] = iLvl; this.recalc(); return true; }
  gain(s) {
    this.aOwned.push(s); if (s[0] >= 'd' && s[1] === '0') this.iRule = this.iDay; const o = this.up(s).oEff; if (o.rev) this.cure(-o.rev);
    const aNew = []; THREATS[this.T].aSyn.forEach((q, i) => { if (!this.aSynOn.includes(i) && q.aIds.every(k => this.has(k))) { this.aSynOn.push(i); aNew.push(i); if (this.perk()?.syn) this.pts(this.perk().syn); } });
    this.recalc(); return aNew;
  }
  // Reverting gives nothing back, but it lets you go quiet again.
  drop(s) { if (!this.has(s)) return false; const aKids = this.aOwned.filter(k => k !== s && this.mLinks[k].length && this.mLinks[k].includes(s) && !this.mLinks[k].some(p => p !== s && this.has(p))); if (aKids.length || this.nPoints < 3) return false; this.pts(-3); this.aOwned = this.aOwned.filter(k => k !== s); delete this.mLvl[s]; this.aSynOn = this.aSynOn.filter(i => THREATS[this.T].aSyn[i].aIds.every(k => this.has(k))); this.recalc(); return true; }

  recalc() {
    const S = {}; STAT_KEYS.forEach(k => { S[k] = 0; }); const sSpec = this.spec(); this.oRule = sSpec ? { f: this.specOf(sSpec).sFlag, k: 0 } : null;
    const fnAdd = (o, k = 1) => { for (const q in o) if (q in S) S[q] += o[q] * k; };
    this.aOwned.forEach(s => fnAdd(this.effOf(s)));
    this.aSynOn.forEach(i => { const q = THREATS[this.T].aSyn[i]; fnAdd(q.oEff, this.mFlag.eco && !isBadSyn(q) ? 1.5 : 1); });
    fnAdd(this.perk()?.eff || {}); this.aConds.forEach(id => fnAdd(CONDITIONS.find(q => q.id === id)?.eff || {})); this.aCards.forEach(id => fnAdd(CARDS.find(q => q.id === id)?.eff || {})); fnAdd(this.oPerm);
    if (this.oRule) { const k = RULE_FUEL[this.oRule.f]; this.oRule.n = clamp(S[k] / FIT_NORM[k], 0, 1); this.oRule.k = (this.has(sSpec + '4') ? 1 : .5) * (.6 + .8 * this.oRule.n); } S.atbUp += 1.5 * this.rule('gimnasio'); const nOver = this.over(); if (nOver > 0) { S.sig -= nOver * .03; S.fren -= nOver * .05; S.adn -= nOver * .05; this.oStats.over = Math.max(this.oStats.over || 0, nOver); } this.nClumsy = Math.max(.35, 1 - nOver * .085);
    this.mLocal = {};
    this.aMods.forEach(m => { if (m.c !== undefined) { const o = this.mLocal[m.c] ||= {}; o[m.k] = (o[m.k] || 0) + m.v; } else if (m.k in S) S[m.k] += m.v; });
    S.sigRaw = S.sig; S.sig = clamp(S.sig, -.6, .86); ['calor', 'frio', 'arido', 'rico'].forEach(k => { S[k] = clamp(S[k], 0, 1); }); S.let = Math.max(0, S.let); S.muro = clamp(S.muro, 0, 1); S.def = Math.max(-.5, S.def); S.dur = Math.max(-.55, S.dur); S.con = Math.max(-.85, S.con);
    S.fren = Math.max(-.6, S.fren); S.caos = Math.max(-.7, S.caos); ['aire', 'mar', 'tier'].forEach(k => { S[k] = Math.max(-.92, S[k]); });
    this.S = S; this.calcEnv();
  }

  // How comfortable the threat is in each country today: climate, season, wealth, density.
  calcEnv() {
    const { S } = this, oS = THREATS[this.T].oSim, nHeat = this.aConds.reduce((n, id) => n + (CONDITIONS.find(q => q.id === id)?.heat || 0), 0), nDig = this.aConds.reduce((n, id) => n + (CONDITIONS.find(q => q.id === id)?.digital || 0), 0), iDoy = this.doy();
    this.aEnv = this.aEnv || new Float64Array(N_COUNTRIES); this.aCap = this.aCap || new Float64Array(N_COUNTRIES); this.aTemp = this.aTemp || new Float64Array(N_COUNTRIES);
    if (!(this.aEnv instanceof Float64Array)) { this.aEnv = new Float64Array(N_COUNTRIES); this.aCap = new Float64Array(N_COUNTRIES); this.aTemp = new Float64Array(N_COUNTRIES); }
    for (let i = 0; i < N_COUNTRIES; i++) {
      const p = COUNTRIES[i], oC = this.aC[i], nAmp = 1.5 + Math.abs(p.lat) * .22;
      const nT = p.temp + nHeat + nAmp * Math.cos(2 * Math.PI * (iDoy - 200) / 365) * (p.lat >= 0 ? 1 : -1); this.aTemp[i] = nT;
      const nHot = clamp((nT - 21) / 13, 0, 1), nCold = clamp((11 - nT) / 24, 0, 1), nWinter = clamp((13 - nT) / 15, 0, 1), nSummer = clamp((nT - 19) / 12, 0, 1), nHum = clamp((nT - 16) / 10, 0, 1) * (1 - p.arid);
      let n = (1 - oS.sHot * nHot * (1 - S.calor)) * (1 - oS.sCold * nCold * (1 - S.frio)) * (1 - oS.sArid * p.arid * (1 - S.arido));
      n *= 1 - oS.sHealth * p.health * (1 - S.rico) * (.35 + .65 * oC.o);
      const nHdi = clamp((p.hdi + nDig - .4) / .54, 0, 1.1); n *= 1 + oS.digital * (.28 + .95 * nHdi * (.4 + .6 * oC.o) - 1);
      n *= .72 + .5 * p.densN * (1 + S.urb) + (1 - p.densN) * S.rur * .75;
      n *= 1 + S.pobre * (1 - p.rich); n *= 1 + S.inv * nWinter; n *= 1 + S.ver * nSummer; n *= 1 + S.hum * nHum;
      if (S.viejo) n *= 1 + S.viejo * clamp((p.age - 28) / 18, 0, 1); if (S.joven) n *= 1 + S.joven * clamp((30 - p.age) / 12, 0, 1);
      this.aEnv[i] = n;
      this.aCap[i] = this.T === 'ia' ? clamp(.42 + .58 * nHdi + S.cap, 0, 1) : this.T === 'idea' ? clamp(.6 + .38 * nHdi + S.cap, 0, 1) : this.T === 'nanobots' ? clamp(.6 + .45 * p.rich + S.cap, 0, 1) : 1;
    }
  }

  // An explosive outbreak swamps the laboratories: rewards fast builds.
  surge() { const k = this.rule('desborde'); return clamp((this.nRush || 0) * 62 * (1 + k), 0, .55 + .17 * k); }
  research(i) { const o = this.aC[i], p = COUNTRIES[i], g = GOVS[o.gov]; return p.rc * g.res * (THREATS[this.T].oSim.sHealth ? 1 : 1 - .4 * this.S.rico * p.health) * Math.max(0, 1 + (this.mLocal[i]?.res || 0)) * (this.bast('lab') ? 1.4 : 1) * Math.pow(o.a, .8) * Math.pow(o.o, 1.15) * (1 - o.D) * (1 - Math.min(.95, o.I * (.45 + (this.perk()?.brain || 0)))); }
  force(i) { const o = this.aC[i], p = COUNTRIES[i]; return p.mil * GOVS[o.gov].mil * DIFFS[this.sDiff].mil * this.condK('mil') * (.15 + .85 * o.o) * (1 - o.D) * Math.max(.05, 1 + (this.mLocal[i]?.mil || 0)) * (this.rule('legion') && this.near(i, .04) >= 2 ? 1 - .6 * this.rule('legion') : 1); }
  near(i, nMin) { let k = 0; for (const j of COUNTRIES[i].links) if (this.aC[j].I > nMin) k++; return k; }
  threatK() { // Global multiplier given by each threat's own mechanic.
    if (this.T === 'bacteria') return 1 - .72 * Math.max(0, this.nAtb - this.resist());
    if (this.T === 'idea') return .42 + 1.15 * this.nMeter;
    if (this.T === 'nanobots') return this.iSlow > this.iDay ? .45 : 1;
    return 1;
  }
  resist() { return clamp(this.nMeter + this.S.atb * .62, 0, 1); }

  // ---------- Daily rates, shared by the simulation and by the forecast shown before buying ----------
  grow(i, nK) {
    const o = this.aC[i], p = COUNTRIES[i], { S } = this, oL = this.mLocal[i], oS = THREATS[this.T].oSim, nRoom = Math.max(0, this.aCap[i] - o.I - o.D - o.R); if (o.I <= 0) return 0;
    const nCon = Math.pow(Math.max(.12, 1 + S.con + (oL?.con || 0) + (this.mCal?.[i]?.con || 0)), .68); let nBeta = oS.B * DIFFS[this.sDiff].spread * nCon * this.aEnv[i] * nK * this.nClumsy * (1 - o.lock * .55 * (1 - S.muro * .4)) * (1 + .3 * (1 - o.o));
    if (this.bast('mil')) nBeta *= .82; if (this.iAimC >= 0 && (i === this.iAimC || p.links.includes(this.iAimC))) nBeta *= i === this.iAimC ? 1.3 : 1.1; if (oL?.rico) nBeta *= 1 + oL.rico * p.health * oS.sHealth;
    if (S.red || this.T === 'hongo') { const k = this.near(i, .01); nBeta *= 1 + (this.T === 'hongo' ? .14 : 0) * Math.min(3, k) + S.red * .3 * Math.min(1, k / 3); if (this.rule('pina') && k >= 3) nBeta *= 1 + .9 * this.rule('pina'); }
    if (!this.bDetected) nBeta *= 1 + .5 * this.rule('latente'); if (this.wave()) nBeta *= 1 + .9 * this.rule('oleadas'); if (this.rule('gimnasio')) nBeta *= 1 + .45 * this.rule('gimnasio') * this.resist(); if (o.o < .22 && this.rule('derrumbe')) nBeta *= 1 + .8 * this.rule('derrumbe');
    let dI = nBeta * (o.I + .14 * this.rule('muerte') * o.D) * nRoom * Math.pow(nRoom, .35) / Math.max(.2, 1 - o.D);
    if (o.ships) dI += o.ships * .0042 * (1 + S.con * .35) / (.35 + this.force(i) * 1.6 / (1 + S.def)) * nRoom; return dI;
  }
  wave() { return !!this.rule('oleadas') && (this.iDay - (this.iRule || 0)) % 70 < 16; }
  shot(i) {
    const o = this.aC[i], { S } = this; let nF = this.force(i) * (.12 + .88 * o.a); if (this.T === 'alien') for (const j of COUNTRIES[i].links) if (this.aC[j].I < .02) nF += this.force(j) * this.aC[j].a * .22;
    return Math.min(o.I * .5, THREATS[this.T].oSim.milKill * nF * 1.35 / (1 + S.def * 1.25) * o.I / (o.I + .14)) * (1 - Math.min(.7, S.volver * .6));
  }
  lethal(i) { const o = this.aC[i], oS = THREATS[this.T].oSim, nCare = oS.sHealth ? 1 - .4 * COUNTRIES[i].health * o.o * (1 - this.S.rico) : 1; return Math.min(.4, (oS.let0 + this.S.let) * nCare * (1 + .5 * (1 - o.o))); }
  fades(i) { const o = this.aC[i], nF = THREATS[this.T].oSim.fade; return nF ? o.I * nF / Math.max(.3, 1 + this.S.dur * 1.25) * (1.35 - .7 * this.nMeter) * (.6 + .6 * COUNTRIES[i].hdi) : 0; }
  // Once the world knows you, hiding still helps, but less.
  visible() { return Math.max(.004, (THREATS[this.T].oSim.g0 + this.S.grav) * (1 - (this.bDetected ? .6 : 1) * this.S.sig)) + this.S.let * 6; }
  alarmK() { return this.bDetected ? 1 - .3 * this.rule('latente') : 1; }
  brake() { return 1 + Math.max(-.55, this.S.fren); }

  // ---------- One day ----------
  step() {
    if (this.bOver) return;
    this.iDay++; const oD = DIFFS[this.sDiff], oT = THREATS[this.T], oS = oT.oSim, iBefore = this.aMods.length;
    this.aMods = this.aMods.filter(m => m.u > this.iDay); this.aPol = this.aPol.filter(m => m.u > this.iDay);
    this.stepCalendar(); if (this.aMods.length !== iBefore) this.recalc(); else if (this.iDay % 4 === 0) this.calcEnv();
    const { S } = this, nK = this.threatK(), nTrial = this.nCure > .75 ? .82 : this.nCure > .5 ? .91 : 1, nVis = this.visible(), nVigK = oD.vig * this.condK('vig') * this.alarmK(), nLockK = this.condK('lock');
    const nWorldFear = (.0022 + .021 * Math.pow(this.nInf + this.nDead, .4)) * (1 - Math.max(0, S.sig) * .3) * (.8 + S.grav * 2.1);
    let nNewI = 0, nNewD = 0, nDetect = 0, nEnergy = 0; const nDom0 = this.nDom, nI0 = this.nInf + this.nDead;
    if (this.nCure >= 1) this.nDeploy = Math.min(1, this.nDeploy + (this.mFlag.planta ? 2 : 1) / (70 * (1 + Math.max(0, S.fren) * .35)));
    for (let i = 0; i < N_COUNTRIES; i++) {
      const o = this.aC[i], p = COUNTRIES[i], g = GOVS[o.gov], oL = this.mLocal[i], oCal = this.mCal?.[i]; let dD = 0;
      if (o.I > 0) {
        const nRoom = Math.max(0, this.aCap[i] - o.I - o.D - o.R);
        let dI = this.grow(i, nK * nTrial);
        dI = Math.min(dI, nRoom * .5);
        // Armed response: capacity is limited, so big hordes overwhelm it.
        if (oS.milKill) {
          const nKill = this.shot(i);
          o.I -= nKill; if (this.T !== 'alien') { o.D += nKill; dD += nKill * .6; } else if (o.ships && this.rnd() < nKill * .9) { o.ships--; this.news(`Derribada una nave en ${p.n}`, 1); }
        }
        if (oS.fade) o.I -= this.fades(i);
        o.I += dI; nNewI += dI * p.popShare;
        const k = o.I * this.lethal(i); o.I -= k; o.D += k; dD += k;
        if (this.nDeploy > 0 && !(o.spore && this.nDeploy < 1.01 && this.iDay < (this.iCureDay || 0) + 170)) { const r = this.nDeploy * (.010 + .045 * p.health) * (.15 + .85 * o.o) / (1 + Math.max(0, S.fren) * .25 + S.dur * .2); const x = o.I * r * 1.4; o.I -= x; o.R += x; }
        if (o.I * p.pop < 1 && this.iDay > 5) o.I = 0;
        nDetect += Math.pow(o.I, .35) * (.25 + p.health) * nVis; nEnergy += o.I * p.gdpShare;
      }
      if (this.nDeploy > 0) { const nS = 1 - o.I - o.D - o.R; if (nS > 0) { const x = nS * this.nDeploy * (.006 + .03 * p.health) * (.15 + .85 * o.o); o.R += x; } }
      
      // Awareness of the government.
      if (this.bDetected || o.I > 0) {
        let nA = nVis * Math.pow(o.I, .4) * .13 + dD * 2.6; if (this.bDetected) nA += (.0065 * this.nAware + nWorldFear * (.55 + .7 * p.health)) * (1 - o.a); else nA *= .3;
        let nVig = g.vig; if (g.flip) nVig *= ((this.iDay / 45 + i) | 0) % 2 ? 1.5 : .5;
        o.a = clamp(o.a + nA * nVig * nVigK * (1 - o.a * .55) - (o.I < 1e-5 && this.nAware < .2 ? .0012 : 0), 0, this.bDetected ? 1 : .35);
      }
      if (this.rule('olvido') && this.bDetected) o.a *= 1 - .0045 * this.rule('olvido');
      if (this.rule('terror')) o.o = Math.max(0, o.o - .0026 * this.rule('terror') * o.a * (o.I > 1e-4 ? 1 : .35));
      this.stepMeasures(i, o, p, g, nLockK);
      const nCaos = 1 + S.caos * 1.65 + (oCal?.caos || 0);
      o.o = clamp(o.o - Math.max(.1, nCaos) * (o.I * (.0016 + S.grav * .0075) + o.lock * .0007) - dD * 1.55 * Math.max(.3, 1 + S.caos) + .0022 * (1 - o.o) * (1 - Math.min(1, o.I * 1.5)) * (1 - o.D), 0, 1);
      if (o.o < .18 && o.D < 1) { const nS = Math.max(0, 1 - o.I - o.D), k = nS * (.0042 + Math.max(0, S.caos) * .0016) * (1 - o.o / .18); const nR = o.R > 0 ? Math.min(o.R, k * o.R / Math.max(1e-6, nS)) : 0; o.R -= nR; o.D += k; dD += k; }
      if (this.nChaos > .45) o.o = Math.max(0, o.o - .0035 * (this.nChaos - .45) * Math.max(.4, 1 + S.caos * .5));
      if (!(o.I > 0)) o.I = 0;
      nNewD += dD * p.popShare;
      if (o.o < .2 && !o.down) { o.down = 1; this.oStats.fallen++; this.aFx.push({ k: 'fall', c: i }); if (this.rule('derrumbe')) { this.pts(4 * this.rule('derrumbe')); this.cure(-.01 * this.rule('derrumbe')); } if (p.popRank < 60) this.news(`Anarquía en ${p.n}`, p.popRank < 22 ? 2 : 1); if (this.mFlag.domino) p.links.forEach(j => this.order(j, -.14)); } else if (o.down && o.o > .45) o.down = 0;
    }
    if (this.rule('oleadas') && (this.iDay - (this.iRule || 0)) % 70 === 0) { this.news('Llega una oleada: 16 días de crecimiento disparado', 2); this.aFx.push({ k: 'shake' }); }
    this.nRush = (this.nRush || 0) * .94 + nNewI * .06; this.stepSpread(S); this.stepTrips(); this.stepThreat(nNewI, nEnergy); this.tally();
    this.stepWorld(nDetect, oD); this.stepIncome(nNewI, nNewD, nEnergy); this.stepProjects(); this.stepAgenda(oD);
    const q = this.oStats; q.peak = Math.max(q.peak, this.nCure); if (this.T === 'hongo') q.net = Math.max(q.net, this.nMeter); if (this.T === 'alien') q.ships = Math.max(q.ships, this.aC.reduce((n, o) => n + o.ships, 0));
    if (this.iDay % 4 === 0) { this.aHist.push([this.iDay, +this.nInf.toFixed(4), +this.nDead.toFixed(4), +this.nCure.toFixed(3), +this.nOrder.toFixed(3)]); if (this.aHist.length > 420) this.aHist = this.aHist.filter((_, k) => k % 2 === 0); }
    this.stepTactics(oD, nDom0, nI0); if (!this.bOver) this.checkEnd();
  }

  stepMeasures(i, o, p, g, nLockK) {
    if (!this.bDetected) return; const nFear = Math.max(o.a, p.remote ? this.nAware * 1.15 : this.nAware * .6), nT = g.shut * (p.remote ? .72 : 1);
    if (o.o < .22) { if (!o.air || !o.land || !o.sea) { o.air = o.sea = o.land = true; o.fort = 0; } o.lock = Math.max(0, o.lock - .02); return; }
    if (!(o.hold > this.iDay)) {
      const fnShut = (k, n) => { if (o[k] && nFear > n * nT && this.rnd() < .022) { o[k] = false; o.cl = this.iDay; this.aFx.push({ k: 'close', c: i }); if (p.hubRank < 16 || this.rnd() < .12) this.news(`${p.n} cierra ${k === 'air' ? 'su espacio aéreo' : k === 'sea' ? 'sus puertos' : 'sus fronteras terrestres'}`, 0); } };
      fnShut('air', .3); fnShut('land', .38); if (p.sea) fnShut('sea', .46);
      if (!o.fort && (!o.air || !o.sea || !o.land) && this.iDay - o.cl > 95 && nFear < .75 && this.rnd() < .0045) { o.air = o.sea = o.land = true; o.hold = this.iDay + 40; if (p.hubRank < 40) this.news(`${p.n} reabre fronteras: «Hay que vivir»`, 0); }
    }
    const nGoal = o.a > .26 * g.shut ? clamp(o.a * g.lock * nLockK * .95, 0, 1) : 0; o.lock += clamp(nGoal - o.lock, -.012, .014);
  }

  // Visits every route with its chance of carrying the threat today from i to j.
  routes(fn, nMinI = 0) {
    const { S, aC } = this, aK = this.aimK(), oS = THREATS[this.T].oSim, nLeak = .015 + S.muro * .4 + .12 * this.nChaos, fnOpen = (o, k) => o[k] ? 1 : o.fort ? nLeak * .4 : nLeak, nHide = this.bDetected ? 1 : 1 + .5 * this.rule('latente');
    const fnTry = (i, j, nP, k) => { const a = aC[i]; if (a.I < 1e-6 && !nMinI) return; const b = aC[j]; if (b.I > .004 || b.D > .9) return; fn(i, j, k, (aK ? aK[j] : 1) * nHide * nP * Math.pow(a.I < 1e-6 ? nMinI : a.I, .45) * fnOpen(a, k) * fnOpen(b, k) * (.2 + .8 * Math.min(1.5, this.aEnv[j])) * (this.T === 'zombies' ? 1.15 - .5 * Math.min(1, this.force(j) * b.a) : 1)); };
    const nSp = (.55 + .45 * DIFFS[this.sDiff].spread) * (1 + 1.6 * this.nChaos);
    if (oS.kAir * (1 + S.aire) > .004) for (const [i, j, w] of AIR_LINKS) { const nP = .021 * nSp * oS.kAir * (1 + S.aire + (this.mCal?.[i]?.aire || 0) + (this.mCal?.[j]?.aire || 0)) * w / 45; fnTry(i, j, nP, 'air'); fnTry(j, i, nP, 'air'); }
    if (oS.kSea) for (let q = 0; q < SEA_LINKS.length; q++) { const [i, j, w] = SEA_LINKS[q]; const nP = .015 * nSp * oS.kSea * (1 + S.mar + (this.mCal?.[i]?.mar || 0)) * w / 45; fnTry(i, j, nP, 'sea'); fnTry(j, i, nP, 'sea'); }
    for (const [i, j] of LAND_LINKS) { const nP = .034 * nSp * oS.kLand * (1 + S.tier + (this.mCal?.[i]?.tier || 0)); fnTry(i, j, nP, 'land'); fnTry(j, i, nP, 'land'); }
  }
  stepSpread(S) {
    const aC = this.aC; this.routes((i, j, k, n) => { if (this.rnd() < n) this.trip(i, j, k); });
    if (this.T === 'alien' && S.aire > .5) { const a = this.choose(i => aC[i].I > .25), b = this.choose(i => aC[i].I <= 0); if (a >= 0 && b >= 0 && this.rnd() < .0035 * S.aire) this.trip(a, b, 'air'); }
  }
  trip(i, j, k, nFrac = 0) { if (this.aTrips.length > 60 || this.aTrips.some(t => t.b === j)) return; const p = COUNTRIES[i], q = COUNTRIES[j]; let nD = Math.abs(p.cx - q.cx); nD = Math.min(nD, MAP_W - nD); const nDist = Math.hypot(nD, p.cy - q.cy); this.aTrips.push({ a: i, b: j, k, s: this.iDay, e: this.iDay + Math.max(2, Math.round(k === 'air' ? 1.5 + nDist / 260 : k === 'sea' ? 5 + nDist / 70 : 2 + nDist / 60)), f: nFrac }); }
  stepTrips() { const a = []; for (const t of this.aTrips) { if (t.e <= this.iDay) { const n = (this.T === 'zombies' ? 4000 : 900) / COUNTRIES[t.b].pop; this.seed(t.b, Math.max(t.f, Math.min(4e-4, n), 4e-6)); } else a.push(t); } this.aTrips = a; }

  // ---------- Special projects ----------
  stepProjects() {
    const nEvery = DIFFS[this.sDiff].proj; if (!nEvery) return; const iMax = this.sDiff === 'apocalipsis' ? 2 : 1;
    if (!this.iNextProj && this.iAlert >= 2) this.iNextProj = this.iDay + 20;
    if (this.iNextProj && this.iDay >= this.iNextProj && this.aProj.length < iMax && this.nCure < 1) {
      this.iNextProj = this.iDay + Math.round(nEvery * (.8 + this.rnd() * .5)); const a = PROJECTS.filter(q => (!q.only || q.only.includes(this.T)) && !this.aProjUsed.includes(q.id)); let r = this.rnd() * a.reduce((n, q) => n + (q.w ? q.w(this) : 1), 0), oP = null; for (const q of a) if ((r -= q.w ? q.w(this) : 1) <= 0) { oP = q; break; }
      const c = this.choose(i => { const o = this.aC[i]; return o.I + o.D < .3 && o.o > .5 && COUNTRIES[i].rcRank < 60 && !this.aProj.some(q => q.c === i); }, i => Math.pow(COUNTRIES[i].rc, .7));
      if (oP && c >= 0) { this.aProjUsed.push(oP.id); this.aProj.push({ id: oP.id, c, p: 0, s: this.iDay, d: Math.round((this.sDiff === 'apocalipsis' ? 95 : 120) * (.9 + this.rnd() * .2)) }); this.aPending.push({ t: 'proj', id: oP.id, c }); this.news(`${COUNTRIES[c].n} anuncia: ${oP.n.toLowerCase()}`, 2); this.aFx.push({ k: 'alert' }, { k: 'close', c }); }
    }
    this.aProj = this.aProj.filter(q => {
      const o = this.aC[q.c], oP = PROJECTS.find(z => z.id === q.id); q.v = clamp(o.o * (1 - (o.I + o.D) * 1.2) * Math.max(.2, 1 + (this.mLocal[q.c]?.res || 0) * .6), .04, 1) / q.d; q.p += q.v;
      if (o.I + o.D > .6 || o.o < .24) { this.pts(14); this.cure(-.03); this.oStats.proj++; this.news(`Abandonan la obra en ${COUNTRIES[q.c].n}: ${oP.n.toLowerCase()}`, 2); this.aPending.push({ t: 'projend', id: q.id, c: q.c, ok: 0 }); return false; }
      if (q.p >= 1) { oP.run(this, q.c); this.recalc(); this.news(`Terminado en ${COUNTRIES[q.c].n}: ${oP.n.toLowerCase()}`, 2); this.aFx.push({ k: 'cure' }, { k: 'shake' }); this.aPending.push({ t: 'projend', id: q.id, c: q.c, ok: 1 }); return false; } return true; });
  }
  newWind() { this.iWind = Math.floor(this.rnd() * 8); this.iWindEnd = this.iDay + 22 + Math.floor(this.rnd() * 26); }
  windTargets(i, nK = 1) { const p = COUNTRIES[i], nA = this.iWind * Math.PI / 4, nR = 190 * (1 + Math.min(2.5, this.S.viento) * .35) * nK; return COUNTRIES.map((q, j) => j).filter(j => { if (j === i) return false; const q = COUNTRIES[j]; let dx = q.cx - p.cx; if (dx > MAP_W / 2) dx -= MAP_W; if (dx < -MAP_W / 2) dx += MAP_W; const dy = q.cy - p.cy, d = Math.hypot(dx, dy); if (d > nR) return false; const c = (dx * Math.cos(nA) + dy * Math.sin(nA)) / d; return c > .55; }); }

  stepThreat(nNewI, nEnergy) {
    const { S } = this;
    if (this.T === 'virus') { this.nMeter += (.0014 + .0050 * Math.pow(this.nInf, .45)) * (1 + S.drift); if (this.nMeter >= 1) { this.nMeter = 0; this.offerMutation('La deriva genética se completa'); } }
    if (this.T === 'bacteria') { this.nAtb = clamp(this.nAware * 1.05 + this.nCure * .25, 0, 1); this.nMeter = clamp(this.nMeter + this.nAtb * Math.pow(this.nInf, .4) * .0040 * (1 + S.atbUp), 0, 1); }
    if (this.T === 'hongo') {
      if (this.iDay >= this.iWindEnd) this.newWind();
      for (let i = 0; i < N_COUNTRIES; i++) { const o = this.aC[i]; if (o.I > .01 && this.rnd() < .0024 * (1 + S.viento * 1.9) * Math.pow(o.I, .4)) { const aIn = this.windTargets(i).filter(j => this.aC[j].I <= 0); if (aIn.length) { const aK = this.aimK(); let r = this.rnd() * aIn.reduce((n, j) => n + (aK ? aK[j] : 1), 0), k = 0; for (; k < aIn.length - 1; k++) if ((r -= aK ? aK[aIn[k]] : 1) <= 0) break; this.trip(i, aIn[k], 'wind'); } } }
      this.nMeter = this.network();
    }
    if (this.T === 'zombies') this.nMeter = this.nInf;
    if (this.T === 'ia') this.nMeter = nEnergy;
    if (this.T === 'nanobots') { this.nMeter = clamp(this.nMeter + (.0014 + Math.min(.011, nNewI * 1.3 + .0045 * Math.pow(this.nInf, .5))) * Math.max(.12, 1 + S.err), 0, 1); if (this.nMeter >= 1) { this.nMeter = 0; this.oStats.purges++; let k = 0; const nLoss = .6 * (1 - Math.min(.75, S.volver)); this.aC.forEach((o, i) => { if (o.I > .001 && this.rnd() < .5) { o.I *= 1 - nLoss; k++; this.aFx.push({ k: 'purge', c: i }); } }); this.news(`Purga del enjambre en ${k} países: error de copia`, 2); this.aFx.push({ k: 'shake' }); } }
    if (this.T === 'alien') { this.nShipClock += (1 + S.adn * .5) / 34; if (this.nShipClock >= 1) { this.nShipClock = 0; this.nReserve = Math.min(6, this.nReserve + 1); } this.nMeter = clamp(this.aC.reduce((n, o) => n + o.ships, 0) / 30, 0, 1); }
    if (this.T === 'idea') { this.nHypeBoost *= .985; const n = .5 + .32 * Math.sin(this.iDay / 19 + this.iSeed % 7) + .14 * Math.sin(this.iDay / 7.3 + this.iSeed % 11) + this.nHypeBoost; this.nMeter = clamp(this.nMeter + (n - this.nMeter) * .12, 0, 1); }
  }
  network() { const aSeen = new Uint8Array(N_COUNTRIES); let nBest = 0; for (let i = 0; i < N_COUNTRIES; i++) if (!aSeen[i] && this.aC[i].I > .005) { let n = 0; const a = [i]; aSeen[i] = 1; while (a.length) { const k = a.pop(); n++; for (const j of COUNTRIES[k].links) if (!aSeen[j] && this.aC[j].I > .005) { aSeen[j] = 1; a.push(j); } } nBest = Math.max(nBest, n); } return nBest / 150; }
  offerMutation(sWhy) { const a = []; const aPool = []; for (const b of 'abc') for (let i = 0; i < N_BASE; i++) if (ROW_OF[i] < 3 && !this.has(b + i)) aPool.push(b + i); while (a.length < 3 && aPool.length) a.push(aPool.splice(Math.floor(this.rnd() * aPool.length), 1)[0]); if (a.length) this.aPending.push({ t: 'mut', a, s: sWhy }); }

  tally() { let nI = 0, nD = 0, nO = 0, nR = 0; for (let i = 0; i < N_COUNTRIES; i++) { const o = this.aC[i], w = COUNTRIES[i].popShare; nI += o.I * w; nD += o.D * w; nR += o.R * w; nO += o.o * w; } this.nInf = nI; this.nDead = nD; this.nImm = nR; this.nOrder = nO; this.nDom = nD + (THREATS[this.T].oSim.domI ? nI : 0); this.nChaos = clamp((1 - nO) * .75 + nD * .5, 0, 1); }

  stepWorld(nDetect, oD) {
    if (!this.bDetected) { this.oStats.stealthPop = Math.max(this.oStats.stealthPop, (this.nInf + this.nDead) * WORLD_POP); if (this.iDay > 25 && this.rnd() < nDetect * .55 * oD.vig * this.condK('vig')) this.detect(); }
    let nA = 0, nR = 0; for (let i = 0; i < N_COUNTRIES; i++) { const p = COUNTRIES[i], o = this.aC[i]; nA += o.a * (p.popShare + p.rc) / 2; if (this.bCure && this.nCure < 1) nR += this.research(i); } this.nAware = nA;
    const iOld = this.iAlert; this.iAlert = this.bDetected ? clamp(1 + Math.floor(nA * 5.2), 1, 5) : 0;
    if (this.iAlert > iOld && iOld > 0) { this.news(`Alerta mundial: nivel ${this.iAlert}`, 2); this.aFx.push({ k: 'alert' }); }
    if (!this.bCure && this.iAlert >= 2) { this.bCure = true; this.news(`Empieza el trabajo en ${THREATS[this.T].sCure === 'Vacuna' ? 'una vacuna' : THREATS[this.T].sCure.toLowerCase()}`, 2); this.iNextPolicy = this.iDay + 25; }
    if (this.bCure && this.nCure < 1) {
      this.nRes = Math.max(nR * this.condK('res') * this.condK('coop'), this.ark * .3); const n = this.nRes * (1 - this.surge()) * oD.cure * THREATS[this.T].oSim.kCure / 200 / this.brake(); this.nCureDay = n; const nOld = this.nCure; this.nCure = Math.min(1, this.nCure + n);
      [.25, .5, .75].forEach(q => { if (nOld < q && this.nCure >= q) { this.news(`${THREATS[this.T].sCure}: ${q * 100} % completado`, 2); this.aFx.push({ k: 'cure' }); } });
      if (this.nCure >= 1 && this.rule('segunda') && !this.bSecond) { this.bSecond = 1; this.nCure = 1 - .35 * this.rule('segunda'); this.news(`${THREATS[this.T].sCure}: los resultados no se repiten. Vuelta al ${Math.round(this.nCure * 100)} %`, 2); this.aFx.push({ k: 'shake' }); }
      if (this.nCure >= 1 && this.rule('bastion')) COUNTRIES.map((p, i) => [this.aC[i].I * p.popShare, i]).sort((x, y) => y[0] - x[0]).slice(0, Math.round(12 * this.rule('bastion'))).forEach(([n, i]) => { if (n > 0) this.aC[i].spore = 1; });
      if (this.nCure >= 1) { this.iCureDay = this.iDay; this.news(`${THREATS[this.T].sCure} listo. Empieza el despliegue`, 2); this.aFx.push({ k: 'cured' }, { k: 'shake' }); }
    }
    this.stepPlans(oD);
  }
  detect() { this.bDetected = true; this.iDetect = this.iDay; const c = this.choose(i => this.aC[i].I > 1e-6, i => Math.pow(this.aC[i].I, .4) * (.1 + COUNTRIES[i].health)); this.iFinder = c; if (c >= 0) this.aC[c].a = Math.max(this.aC[c].a, .25); { // The more visible and the less spread you are when found, the bigger the scare.
    const nShock = (.05 + Math.max(0, this.S.grav) * .8 + Math.max(0, (50 - this.nCountries) / 50) * .12) * DIFFS[this.sDiff].vig; this.nShock = nShock; this.aC.forEach((o, i) => { o.a = clamp(o.a + nShock * (.4 + .6 * COUNTRIES[i].health), 0, 1); }); }
    if (this.rule('latente')) this.pts(30 * this.rule('latente')); this.aPending.push({ t: 'found', c }); this.news(`${c >= 0 ? COUNTRIES[c].n : 'Un laboratorio'} da la alarma: descubren «${this.sName}»`, 2); this.aFx.push({ k: 'detect', c }); }
  income(nNewI, nNewD, nEnergy) {
    const oD = DIFFS[this.sDiff], nK = .62 * oD.inc * Math.max(.3, 1 + this.S.adn) * (this.T === 'ia' ? .85 : 1); let n = .08 + nNewI * 88 + nNewD * (THREATS[this.T].oSim.domI ? 26 : 74) * (1 + 1.2 * this.rule('muerte')) + .10 * Math.pow(this.nInf, .5);
    if (this.T === 'ia') n += nEnergy * .16; return (Math.min(3.2, n) + nEnergy * .9 * this.rule('botin')) * nK;
  }
  stepIncome(nNewI, nNewD, nEnergy) {
    this.pts(this.income(nNewI, nNewD, nEnergy));
    this.aPicks = this.aPicks.filter(o => o.u > this.iDay);
    if (this.nInf > 0 && this.aPicks.length < 5 && this.rnd() < .085 + (this.iDay < 60 ? .05 : 0)) { const c = this.choose(i => this.aC[i].I > 1e-6 && !this.aPicks.some(o => o.c === i), i => Math.pow(this.aC[i].I, .25)); if (c >= 0) this.aPicks.push({ id: this.iPickId++, c, u: this.iDay + 17, v: Math.round((1 + this.rnd() * 1.6 + Math.min(2, this.iDay / 420)) * 10) / 10, k: 'pt' }); }
    if (this.bCure && this.nCure < 1 && this.aPicks.length < 6 && this.rnd() < .022) { const c = this.choose(i => this.research(i) > .001 && !this.aPicks.some(o => o.c === i), i => this.research(i)); if (c >= 0) this.aPicks.push({ id: this.iPickId++, c, u: this.iDay + 13, v: .008, k: 'lab' }); }
  }
  collect(id) { const k = this.aPicks.findIndex(o => o.id === id); if (k < 0) return null; const [o] = this.aPicks.splice(k, 1); this.oStats.picks++; if (o.k === 'pt') { o.g = o.v * (this.perk()?.picks || 1) * (this.mFlag.rapaz ? 2 : 1); this.pts(o.g); } else this.cure(-o.v * (this.mFlag.rapaz ? 2 : 1)); return o; }

  stepCalendar() {
    const d = this.date(), n = (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), aOn = CALENDAR.filter(q => { const a = q.from[0] * 100 + q.from[1], b = q.to[0] * 100 + q.to[1]; return a <= b ? n >= a && n <= b : n >= a || n <= b; }).map(q => q.id), sKey = aOn.join();
    if (sKey === this.sCal && this.mCal) return; const aOld = this.sCal ? this.sCal.split(',') : []; this.sCal = sKey; this.aCal = aOn; this.mCal = {};
    aOn.forEach(id => { const q = CALENDAR.find(z => z.id === id); COUNTRIES.forEach((p, i) => { if (q.where(i)) { const o = this.mCal[i] ||= {}; for (const k in q.eff) o[k] = (o[k] || 0) + q.eff[k]; } }); if (!aOld.includes(id) && this.iDay > 1) this.news(`Empieza: ${q.n}. ${q.d}`, 0); });
  }
  nextDates(k = 3) { const a = []; for (let i = 1; i < 366 && a.length < k; i++) { const d = this.date(this.iDay + i); CALENDAR.forEach(q => { if (q.from[0] === d.getUTCMonth() + 1 && q.from[1] === d.getUTCDate()) a.push({ id: q.id, n: q.n, d: q.d, i }); }); } return a; }

  stepAgenda(oD) {
    const fnMile = (id, b, s) => { if (b && !this.mMile[id]) { this.mMile[id] = 1; this.draft(s); } };
    fnMile('c5', this.nCountries >= 5, 'Ya estás en 5 países'); fnMile('c30', this.nCountries >= 30, '30 países afectados'); fnMile('c90', this.nCountries >= 90, 'Medio mundo te conoce');
    fnMile('cure', this.nCure >= .33, `La respuesta mundial llega al ${Math.round(this.nCure * 100)} %`); fnMile('d20', this.nDom >= .2, 'Una de cada cinco personas'); fnMile('d55', this.nDom >= .55, 'Más de la mitad del planeta');
    if (this.iCup && this.iDay >= this.iCup) { this.iCup = 0; this.aPending.push({ t: 'ev', id: 'mundial', c: this.choose(i => COUNTRIES[i].rich > .5 && COUNTRIES[i].popRank < 60, i => 1) }); return; }
    const iL = this.aLater.findIndex(q => q.d <= this.iDay); if (iL >= 0) { const [q] = this.aLater.splice(iL, 1); this.aPending.push({ t: 'ev', id: q.id, c: q.c }); this.iNextEvent = Math.max(this.iNextEvent, this.iDay + 12); return; }
    if (this.iDay >= this.iNextEvent) { this.iNextEvent = this.iDay + Math.round(oD.event * (.7 + this.rnd() * .6) * this.evRate()); this.randomEvent(); }
    if (this.rnd() < .045) this.filler();
  }
  randomEvent() {
    const a = []; for (const q of EVENTS) { if (!q.w || (q.only && !q.only.includes(this.T)) || this.aUsedEv.includes(q.id) || (q.has && !this.has(q.has)) || (q.cond && !q.cond(this))) continue; a.push([q, q.w * (q.has ? 2.4 : q.only && q.only.length === 1 ? 1.5 : 1) / (1 + .7 * (this.mSeen[q.id] || 0))]); }
    let iGuard = 0; while (a.length && iGuard++ < 8) { let r = this.rnd() * a.reduce((n, q) => n + q[1], 0), k = 0; for (; k < a.length - 1; k++) if ((r -= a[k][1]) <= 0) break; const q = a.splice(k, 1)[0][0], c = q.pick ? q.pick(this) : 0; if (c < 0) continue; this.aUsedEv.push(q.id); if (this.aUsedEv.length > 40) this.aUsedEv.splice(0, 8); this.aPending.push({ t: 'ev', id: q.id, c }); return; }
  }
  filler() { const aBase = this.nChaos > .45 ? NEWS_DARK : this.iAlert >= 2 ? NEWS_TENSE.concat(THREATS[this.T].aNews) : this.bDetected ? THREATS[this.T].aNews.concat(NEWS_GENERIC) : NEWS_GENERIC; this.aSaid = this.aSaid || []; const a = aBase.filter(s => !this.aSaid.includes(s)); if (!a.length) { this.aSaid = []; return; } const s = a[Math.floor(this.rnd() * a.length)]; this.aSaid.push(s); const c = this.choose(() => true, i => Math.sqrt(COUNTRIES[i].pop)); this.news(s.replace('{h}', 'vecino de ' + COUNTRIES[c].n).replace('{n}', COUNTRIES[c].n), 0); }
  draft(s) { const aPool = CARDS.filter(q => !this.aCards.includes(q.id) && !(q.not || []).includes(this.T)); const a = []; while (a.length < 3 && aPool.length) { let r = this.rnd() * aPool.reduce((n, q) => n + [0, 6, 3.4, 1.3][q.r], 0), k = 0; for (; k < aPool.length - 1; k++) if ((r -= [0, 6, 3.4, 1.3][aPool[k].r]) <= 0) break; a.push(aPool.splice(k, 1)[0].id); } this.aPending.push({ t: 'card', a, s }); }

  // Resolve the first pending decision; returns the outcome text.
  resolve(k) {
    const o = this.aPending.shift(); if (!o) return ''; let s = '';
    if (o.t === 'ev') { const q = EVENTS.find(z => z.id === o.id); const nM = this.weigh(q.o[k].oFit, o.c).m; s = q.o[k].fn(this, o.c, nM) || ''; this.mSeen[o.id] = (this.mSeen[o.id] || 0) + 1; this.news(`${q.t}: ${s}`, 1); }
    if (o.t === 'card') { const q = CARDS.find(z => z.id === o.a[k]); this.aCards.push(q.id); if (q.flag) this.mFlag[q.flag] = 1; if (q.run) s = q.run(this); if (typeof s !== 'string') s = ''; }
    if (o.t === 'mut') { if (k < 0) { this.pts(6); s = []; } else { this.oStats.muts++; this.nGifts++; s = this.gain(o.a[k]); } }
    if (o.t === 'quit' && k === 0) { this.finish(false); return ''; }
    if (o.t === 'goal') this.takeGoal(k < 0 ? null : o.a[k]);
    if (o.t === 'last' && k >= 0) { const q = LAST.find(z => z.id === o.a[k]); this.bLast = 2; s = q.run(this) || ''; this.news(`${q.n}: ${s}`, 2); }
    this.recalc(); this.tally(); return s;
  }

  // ---------- Active abilities ----------
  ability(id) { return id === 'sabotaje' ? SABOTAGE : THREATS[this.T].aAbilities.find(q => q.sId === id); }
  abCost(id) { const q = this.ability(id); if (id === 'desembarco' && this.nReserve > 0) return 0; if (this.nFreeAct > 0) return 0; return Math.round(q.nCost * (this.mFlag.oficio ? 1 : Math.pow(1.16, Math.min(9, this.mUse[id] || 0))) * (this.perk()?.act || 1) * (.85 + .15 * DIFFS[this.sDiff].cost)); }
  abReady(id) { return Math.max(0, (this.mCd[id] || 0) - this.iDay); }
  abTarget(id, i) {
    const s = this.ability(id).sTarget, o = this.aC[i]; if (s === 'infected') return o.I > 2e-4; if (s === 'proj') return this.aProj.some(q => q.c === i); if (s === 'ripe') return o.I > .25 && !o.ripe;
    if (s === 'border') return o.I < .3 && (COUNTRIES[i].links.some(j => this.aC[j].I > .004) || (COUNTRIES[i].remote && this.nInf > .05) || o.I > 2e-4); return o.D + o.I < .95;
  }
  use(id, c) {
    const q = this.ability(id), n = this.abCost(id); if (this.abReady(id) || this.nPoints < n || (q.sTarget !== 'none' && !this.abTarget(id, c))) return null;
    this.pts(-n); const bFree = id === 'desembarco' && this.nReserve > 0; if (!bFree && this.nFreeAct > 0) this.nFreeAct--; this.strike(id, c); if (!bFree) this.mUse[id] = (this.mUse[id] || 0) + 1; this.mCd[id] = this.iDay + Math.round(q.iCd * (this.perk()?.act ? .75 : 1) * (this.mFlag.oficio ? .6 : 1));
    const o = c >= 0 ? this.aC[c] : null, p = c >= 0 ? COUNTRIES[c] : null; let s = q.sName;
    const fnFocus = nF => { this.seed(c, nF); this.aFx.push({ k: 'hit', c }); };
    // Hitting a laboratory also destroys part of the work already done, in proportion to its weight.
    const fnLab = nK => { if (this.bCure && this.nCure < 1 && this.nRes > 0) this.cure(-nK * Math.min(.5, this.research(c) / this.nRes)); };
    const oPr = this.aProj.find(q => q.c === c); if (oPr) { const nHit = id === 'sabotaje' ? .42 * this.weigh(SABOTAGE.oFit, c).m : ['colapso', 'ciber', 'ridiculo', 'abduccion', 'refugio', 'rayo', 'crisis'].includes(id) ? .28 : .16; oPr.p = Math.max(0, oPr.p - nHit); this.aFx.push({ k: 'hit', c }); }
    switch (id) {
      case 'sabotaje': this.order(c, -.05); s = `Accidente en la obra de ${p.n}. El tercero esta semana.`; break;
      case 'brote': fnFocus(2.5e-3); this.mod('con', .7, 55, { c }); s = `Aterriza un viajero en ${p.n}. Tose.`; break;
      case 'cepa': this.cure(-.08); this.offerMutation('Has forzado un salto de cepa'); s = 'La vacuna que preparan ya no te reconoce.'; break;
      case 'colapso': fnLab(.38); this.mod('res', -.85, 90, { c }); this.mod('rico', .7, 90, { c }); this.order(c, -.1); s = `Los hospitales de ${p.n} cierran urgencias.`; this.aFx.push({ k: 'hit', c }); break;
      case 'suministro': fnFocus(2.5e-3); this.mod('con', .9, 65, { c }); s = `El agua de ${p.n} sabe raro.`; break;
      case 'plasmido': this.nMeter = clamp(this.nMeter + .16, 0, 1); this.cure(-.05); s = 'Compartes apuntes con medio reino bacteriano.'; break;
      case 'espora': o.spore = 1; this.aFx.push({ k: 'hit', c }); s = `Reservorio oculto en ${p.n}.`; break;
      case 'esporada': { const a = this.windTargets(c, 1.8).filter(j => this.aC[j].I < .01).sort((x, y) => this.aEnv[y] * COUNTRIES[y].pop ** .3 - this.aEnv[x] * COUNTRIES[x].pop ** .3).slice(0, 3); a.forEach(j => this.trip(c, j, 'wind', 2e-4)); if (!a.length) { this.pts(n); this.mCd[id] = 0; s = 'El viento no lleva a ningún país libre. Prueba desde otro o espera a que cambie.'; } else s = `Esporas rumbo a ${a.map(j => COUNTRIES[j].n).join(', ')}.`; break; }
      case 'despertar': this.mod('con', 1.1, 60); this.mod('grav', .35, 60); this.mod('caos', .8, 60); this.mod('sig', -.5, 60); this.aFx.push({ k: 'shake' }); s = 'Millones de personas se ponen en pie a la vez.'; break;
      case 'niebla': this.aware(c, -.6); o.air = o.sea = o.land = true; o.fort = 0; o.hold = this.iDay + 50; this.mod('con', .8, 60, { c }); this.seed(c, 1e-3); this.aFx.push({ k: 'hit', c }); s = `${p.n} da el problema por resuelto.`; break;
      case 'marcha': { const j = p.links.filter(k => this.aC[k].I > .004).sort((x, y) => this.aC[y].I - this.aC[x].I)[0]; this.trip(j ?? c, c, 'land', clamp(.022 * (1 + this.S.def), 0, .08)); this.mod('mil', -.5, 60, { c }); s = `La horda se dirige a ${p.n}.`; break; }
      case 'cebo': this.mod('con', 1.5, 50, { c }); this.order(c, -.2); this.mod('mil', -.4, 50, { c }); this.aFx.push({ k: 'hit', c }); s = `Suenan todas las campanas de ${p.n}.`; break;
      case 'refugio': fnLab(.3); fnFocus(1.2e-2); this.mod('mil', -.7, 90, { c }); this.mod('res', -.6, 90, { c }); s = `En un refugio de ${p.n} alguien se rasca el brazo.`; break;
      case 'ciber': fnLab(.38); this.mod('res', -.9, 90, { c }); this.order(c, -.14); this.aFx.push({ k: 'hit', c }); s = `Pantallas azules en todos los laboratorios de ${p.n}.`; break;
      case 'crisis': this.order(c, -.22); p.links.concat(p.links.length ? [] : [this.choose(i => i !== c, i => COUNTRIES[i].gdp)]).forEach(j => { this.order(j, -.12); this.aware(j, -.2); }); this.aware(c, -.35); this.mod('fren', .15, 60); this.aFx.push({ k: 'hit', c }); s = `${p.n} llama a consultas a todos sus embajadores.`; break;
      case 'update': fnFocus(4e-3); this.mod('con', 1, 65, { c }); s = `${p.n}: «Instalando 1 de 4.812. No apague el país».`; break;
      case 'enjambre': fnFocus(4e-3); this.mod('con', .8, 60, { c }); s = `Llueve arena fina en ${p.n}.`; break;
      case 'checksum': this.nMeter = 0; this.iSlow = this.iDay + 10; s = 'Todas las copias coinciden. De momento.'; break;
      case 'cosecha': { o.ripe = 1; const nG = 6 + 60 * Math.pow(p.gdpShare, .6); this.pts(nG); this.mod('res', -1, 500, { c }); this.order(c, -.45); this.aFx.push({ k: 'hit', c }); s = `Las fábricas de ${p.n} ya son tuyas: +${Math.round(nG)}.`; break; }
      case 'desembarco': if (bFree) this.nReserve--; o.ships++; fnFocus(6e-3); o.a = Math.max(o.a, this.bDetected ? .2 : 0); s = `Una sombra redonda cubre ${p.n}.`; this.aFx.push({ k: 'land', c }); break;
      case 'rayo': this.mod('mil', -.75, 70, { c }); this.order(c, -.2); this.kill(c, .015); this.aware(null, .025); this.aFx.push({ k: 'beam', c }, { k: 'shake' }); s = `Columna de luz sobre ${p.n}.`; break;
      case 'abduccion': fnLab(.38); this.mod('res', -.85, 100, { c }); this.aware(c, -.35); this.pts(2); this.aFx.push({ k: 'hit', c }); s = `Faltan 300 investigadores y una vaca en ${p.n}.`; break;
      case 'viral': fnFocus(5e-3); this.mod('con', 1.2, 50, { c }); s = `${p.n} no habla de otra cosa.`; break;
      case 'influencer': this.nHypeBoost = Math.min(.7, this.nHypeBoost + .55); this.nMeter = Math.min(1, this.nMeter + .25); s = 'Alguien con 90 millones de seguidores asiente muy serio.'; break;
      case 'ridiculo': fnLab(.38); this.mod('res', -.85, 90, { c }); this.aware(c, -.3); this.aFx.push({ k: 'hit', c }); s = `Los expertos de ${p.n} ya solo salen en memes.`; break;
    }
    this.news(s, 1); this.recalc(); this.tally(); return s;
  }

  checkEnd() {
    if (this.nDom >= this.nTarget) { this.finish(true); return; }
    if (this.iDay > 30 && !this.aTrips.length && this.nInf * WORLD_POP < 40 && !(this.T === 'alien' && this.nReserve > 0 && this.nCure < 1)) this.finish(false);
    else if (this.nDeploy >= 1 && this.nInf < .002) this.finish(false);
    else if (this.iDay > 2600) this.finish(false);
  }
  endings() { return ENDINGS[this.T].map((q, i) => !q.t || q.t(this) ? i : -1).filter(i => i >= 0); }
  finish(bWon) { this.bOver = true; this.bWon = bWon; const nD = { brote: 1, epidemia: 2, catastrofe: 3.2, apocalipsis: 5 }[this.sDiff]; this.nScore = Math.round(nD * ((bWon ? 1000 + Math.max(0, 1500 - this.iDay) * .6 : 0) + this.nDom / this.nTarget * 600 + this.aSynOn.length * 40 + (1 - this.nCure) * 250)); this.aFx.push({ k: 'end' }); }

  // ---------- Intelligence report used by the country sheet ----------
  // Rates of today with the current build: the raw material of every forecast.
  rates() {
    const oS = THREATS[this.T].oSim, oD = DIFFS[this.sDiff], nK = this.threatK() * (this.nCure > .75 ? .82 : this.nCure > .5 ? .91 : 1), nVis = this.visible(); let nI = 0, nD = 0, nShot = 0, nFade = 0, nE = 0, nSee = 0, nA = 0, nRes = 0;
    const aG = COUNTRIES.map((p, i) => { const o = this.aC[i]; let g = 0; if (this.bCure) nRes += this.research(i) * (1 - .0045 * 45 * this.rule('olvido')); if (o.I > 0) { g = this.grow(i, nK); const l = o.I * this.lethal(i), s = oS.milKill ? this.shot(i) : 0; nI += g * p.popShare; nD += l * p.popShare; nShot += s * p.popShare; nFade += this.fades(i) * p.popShare; nE += o.I * p.gdpShare; nSee += Math.pow(o.I, .35) * (.25 + p.health) * nVis; nA += (nVis * Math.pow(o.I, .4) * .13 + l * 2.6) * GOVS[o.gov].vig * (1 - o.a * .55) * (p.popShare + p.rc) / 2; } return g; });
    const mIn = {}; this.routes((i, j, k, n) => { if (this.aC[j].I <= 0) mIn[j] = (mIn[j] || 0) + n; }); if (this.T === 'hongo') for (let i = 0; i < N_COUNTRIES; i++) if (this.aC[i].I > .01) { const a = this.windTargets(i).filter(j => this.aC[j].I <= 0), n = .0024 * (1 + this.S.viento * 1.9) * Math.pow(this.aC[i].I, .4); a.forEach(j => { mIn[j] = (mIn[j] || 0) + n / a.length; }); }
    let nNew = Object.values(mIn).reduce((n, q) => n + 1 - Math.exp(-q * 30), 0); if (this.rule('cadena')) nNew *= 1 + .6 * this.rule('cadena'); if (this.T === 'alien' && this.S.aire > .5 && this.nCountries < N_COUNTRIES) nNew += .0035 * 30 * this.S.aire;
    const nFear = (.0065 * this.nAware + (.0022 + .021 * Math.pow(this.nInf + this.nDead, .4)) * (1 - Math.max(0, this.S.sig) * .3) * (.8 + this.S.grav * 2.1)) * (1 - this.nAware);
    return { aG, grow: nI, dead: nD, shot: nShot, fade: nFade, net: nI - nShot - nFade, trips: nNew, seen: nSee * .55 * oD.vig * this.condK('vig'), alarm: (nA + (this.bDetected ? nFear : 0)) * this.alarmK() - (this.bDetected ? this.nAware * .0045 * this.rule('olvido') : 0), cure: nRes * (1 - this.surge()) / this.brake(), brake: this.brake(), caos: Math.max(.1, 1 + this.S.caos * 1.65) + 2.1 * this.rule('terror') * this.nAware, pay: this.income(nI, nD, nE) };
  }
  // What a purchase changes today: runs the rates with and without it. s is an upgrade or a list; iLvl asks for its second level.
  impact(s, iLvl = 0) {
    const aO = this.aOwned, aS = this.aSynOn, mL = this.mLvl, iR = this.iRule, aNew = [].concat(s); const a = this.rates(), aE = this.aEnv.slice();
    if (iLvl) this.mLvl = { ...mL, [s]: iLvl }; else { this.aOwned = [...aO, ...aNew]; this.aSynOn = [...aS]; THREATS[this.T].aSyn.forEach((q, i) => { if (!this.aSynOn.includes(i) && q.aIds.every(k => this.has(k))) this.aSynOn.push(i); }); if (aNew.some(k => k[0] >= 'd' && k[1] === '0')) this.iRule = this.iDay; }
    this.recalc(); const b = this.rates(), aE2 = this.aEnv.slice(), oRule = this.oRule; this.aOwned = aO; this.aSynOn = aS; this.mLvl = mL; this.iRule = iR; this.recalc();
    // Countries that change more than the rest: where you already are, and where you could go next.
    const fnTop = (fnIn, fnGain) => COUNTRIES.map((p, i) => fnIn(i) ? [fnGain(i, p), i] : null).filter(q => q && q[0] > 0).sort((x, y) => y[0] - x[0]).slice(0, 3).map(q => q[1]);
    const fnR = i => aE[i] > 0 ? aE2[i] / aE[i] - 1 : 0, aR = COUNTRIES.map((_, i) => fnR(i)).sort((x, y) => x - y), nMid = Math.max(0, aR[aR.length >> 1]), nCut = nMid + .1;
    return { a, b, oRule, aHere: fnTop(i => this.aC[i].I > 1e-3 && this.aC[i].I < .8 && fnR(i) > nCut, (i, p) => (b.aG[i] - a.aG[i]) * p.popShare), aNext: fnTop(i => this.aC[i].I <= 1e-3 && !this.aC[i].was && fnR(i) > nCut, (i, p) => fnR(i) * Math.pow(p.popShare, .6)) };
  }
  affinity(i) { let n = 0; for (let k = 0; k < N_COUNTRIES; k++) if (this.aEnv[k] > n) n = this.aEnv[k]; return clamp(this.aEnv[i] / (n * .94), 0, 1); }
}
