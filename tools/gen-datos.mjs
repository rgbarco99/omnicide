// Builds src/datos.js: simplified world topology, real population and country indicators.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const topojson = { ...require('topojson-client'), ...require('topojson-simplify') };
const wc = require('world-countries');
const oTopo = require('world-atlas/countries-50m.json');

const parseCsv = s => {
  const aRows = s.trim().split(/\r?\n/).map(l => {
    const a = []; let c = '', q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { a.push(c); c = ''; } else c += ch; }
    a.push(c); return a;
  });
  const h = aRows.shift(); return aRows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
};
const mPop = {}, mGdp = {};
for (const r of parseCsv(fs.readFileSync('raw/population.csv', 'utf8'))) if (r.Value) mPop[r['Country Code']] = +r.Value;
for (const r of parseCsv(fs.readFileSync('raw/gdp.csv', 'utf8'))) if (r.Value) mGdp[r['Country Code']] = +r.Value;
const mOwid = {};
for (const r of parseCsv(fs.readFileSync('raw/owid-covid-latest.csv', 'utf8'))) mOwid[r.iso_code] = r;
const mTemp = {};
for (const r of require('country-json/src/country-by-yearly-average-temperature.json')) mTemp[r.country] = r.temperature;

// Small territories are folded into a neighbour or a named island group.
const mMerge = {
  AND: 'ESP', MCO: 'FRA', SMR: 'ITA', VAT: 'ITA', LIE: 'CHE', JEY: 'GBR', GGY: 'GBR', IMN: 'GBR', GIB: 'GBR', FRO: 'DNK', ALA: 'FIN', HKG: 'CHN', MAC: 'CHN'
};
const aGroups = {
  XCA: ['Pequeñas Antillas', 'AIA ABW ATG BRB BLM CUW DMA GRD KNA LCA MAF MSR SXM TCA VCT VGB VIR CYM BMU'.split(' ')],
  XPA: ['Islas del Pacífico', 'ASM COK FSM GUM KIR MHL MNP NCL NIU NRU PYF PLW TON TUV WSM WLF VUT PCN NFK'.split(' ')],
  XIN: ['Islas del Índico', 'MUS SYC COM MDV IOT'.split(' ')],
  XAT: ['Cabo Verde y Santo Tomé', 'CPV STP SHN'.split(' ')]
};
for (const [g, [, a]] of Object.entries(aGroups)) a.forEach(c => mMerge[c] = g);
const aSkip = new Set('ATA FLK ATF HMD SGS SPM IOT PCN NFK SHN'.split(' '));

const W = 2000, R = W / (2 * Math.PI);
const mil = lat => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * Math.PI / 180));
const Y0 = mil(81) * R;
const proj = ([lon, lat]) => [(lon + 180) / 360 * W, Y0 - mil(lat) * R];

// Decode arcs to absolute coordinates and project them.
const { scale, translate } = oTopo.transform;
const aArcs = oTopo.arcs.map(arc => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return proj([x * scale[0] + translate[0], y * scale[1] + translate[1]]); }); });
const oPlanar = { type: 'Topology', arcs: aArcs, objects: { c: { type: 'GeometryCollection', geometries: [] } } };
const mByNum = {}; wc.forEach(c => mByNum[c.ccn3] = c);
const mGeoms = {};
for (const g of oTopo.objects.countries.geometries) {
  let sId = g.id ? mByNum[g.id]?.cca3 : null;
  if (!sId) { const n = g.properties.name; sId = n === 'Kosovo' ? 'UNK' : n === 'Somaliland' ? 'SOM' : n === 'N. Cyprus' ? 'CYP' : null; if (!sId) { console.log('skip geometry', n); continue; } }
  if (g.properties.name === 'Kosovo') sId = 'UNK';
  if (aSkip.has(sId)) continue;
  sId = mMerge[sId] || sId; (mGeoms[sId] ||= []).push(g);
}
const oSimplified = topojson.presimplify(oPlanar);
oSimplified.objects.c.geometries = Object.entries(mGeoms).map(([id, a]) => ({ ...topojson.mergeArcs(oSimplified, a), id }));
let oS = topojson.simplify(oSimplified, 0.95);
oS = topojson.filter(oS, topojson.filterWeight(oS, 1.6));
// Microstates and island groups that vanish when simplified get small octagons so they can be tapped.
const octagon = c => { const [x, y] = proj([c.latlng[1], c.latlng[0]]), ring = []; for (let i = 0; i <= 8; i++) ring.push([x + 2.3 * Math.cos(i * Math.PI / 4 + .39), y + 2.3 * Math.sin(i * Math.PI / 4 + .39)]); oS.arcs.push(ring); return [[oS.arcs.length - 1]]; };
const mHave = Object.fromEntries(oS.objects.c.geometries.map(g => [g.id, g]));
for (const id of Object.keys(mGeoms)) {
  if (!mHave[id] || aGroups[id]) {
    const aMembers = aGroups[id] ? aGroups[id][1].filter(m => !aSkip.has(m)) : [id];
    const g = mHave[id] || { type: 'MultiPolygon', id, arcs: [] };
    if (g.type === 'Polygon') { g.type = 'MultiPolygon'; g.arcs = [g.arcs]; }
    if (!mHave[id]) oS.objects.c.geometries.push(g);
    aMembers.forEach(m => { const c = wc.find(q => q.cca3 === m); if (c) g.arcs.push(octagon(c)); });
    console.log('octagons', id, aMembers.length);
  }
}
const aGeoms = oS.objects.c.geometries;

const mNamesFix = { SGP: 'Singapur', MLT: 'Malta', UNK: 'Kosovo', COD: 'R. D. del Congo', COG: 'Congo', CAF: 'República Centroafricana', SWZ: 'Esuatini', MKD: 'Macedonia del Norte', USA: 'Estados Unidos', GBR: 'Reino Unido', ARE: 'Emiratos Árabes Unidos', CZE: 'Chequia', BIH: 'Bosnia y Herzegovina', PSE: 'Palestina', TLS: 'Timor Oriental', CIV: 'Costa de Marfil', TTO: 'Trinidad y Tobago', PNG: 'Papúa Nueva Guinea', ESH: 'Sáhara Occidental', SAU: 'Arabia Saudí', DOM: 'República Dominicana', KOR: 'Corea del Sur', PRK: 'Corea del Norte', GNB: 'Guinea-Bisáu', MMR: 'Birmania', TUR: 'Turquía', IRQ: 'Irak', QAT: 'Catar', ZWE: 'Zimbabue', KEN: 'Kenia', RWA: 'Ruanda', DJI: 'Yibuti', LSO: 'Lesoto', BWA: 'Botsuana', MWI: 'Malaui', BHR: 'Baréin', BGD: 'Bangladés', VNM: 'Vietnam', IRN: 'Irán', NZL: 'Nueva Zelanda', FJI: 'Fiyi', SLB: 'Islas Salomón', UZB: 'Uzbekistán', KAZ: 'Kazajistán', LAO: 'Laos', RUS: 'Rusia', MDA: 'Moldavia' };
const mPopExtra = { TWN: 23.3e6, ESH: 0.6e6, UNK: mPop.XKX };
const mGdpExtra = { TWN: 800e9, PRK: 25e9, ERI: 2.6e9, SSD: 5e9, YEM: 19e9, CUB: 107e9, SYR: 21e9, AFG: 17e9, UNK: mGdp.XKX, ESH: 1e9, GRL: 3.3e9, VEN: 100e9, TKM: 60e9, LBN: 25e9, XCA: 45e9, XPA: 30e9, XIN: 25e9, XAT: 3.5e9 };
const mTempFix = { UNK: 10.5, SSD: 27.9, PSE: 19.5, XCA: 26.8, XPA: 26, XIN: 26, XAT: 24, SRB: 11, MNE: 10, GRL: -18, TUR: 11.5, CIV: 26.4, COD: 24, COG: 24.6, MMR: 23, SWZ: 20.5, MKD: 10.5, CZE: 8.3, TLS: 25, FSM: 26, RUS: -4, CAN: -5, USA: 9.5, CHN: 7.5, PRI: 25.5, TWN: 21.5, LBY: 22, ESH: 22, KOR: 12, PRK: 6.5, BHS: 25, GMB: 27.5, LAO: 23, IRN: 17.5, SYR: 18, VNM: 24.5, TZA: 22.5, BRN: 27, MDA: 10, VEN: 25.5, BOL: 21, PSE_: 0 };
const mAltTemp = { USA: 'United States', RUS: 'Russian Federation', GBR: 'United Kingdom', FJI: 'Fiji Islands' };
const aArid = { DZA: .9, EGY: 1, LBY: 1, SAU: 1, ARE: 1, QAT: 1, KWT: 1, BHR: .9, OMN: .95, YEM: .9, IRQ: .8, IRN: .75, JOR: .9, SYR: .7, ISR: .65, PSE: .7, NER: .95, MRT: 1, MLI: .85, TCD: .85, SDN: .85, ERI: .8, DJI: .9, SOM: .85, ESH: 1, NAM: .85, BWA: .75, AUS: .7, TKM: .9, UZB: .8, KAZ: .65, MNG: .7, AFG: .75, PAK: .7, TUN: .65, MAR: .6, CHL: .45, PER: .45, MEX: .45, USA: .3, ESP: .4, CHN: .3, IND: .3, ZAF: .45, BFA: .6, SEN: .5, TJK: .5, KGZ: .5, ARG: .4, CYP: .45, LBN: .4, ETH: .4, KEN: .4, XAT: .5, TUR: .35, GRC: .3, AZE: .4, ARM: .4, GRL: .2, BOL: .35, LSO: .3, ZWE: .4, GMB: .4, PRT: .3, ITA: .2 };
const aNuke = new Set('USA RUS CHN FRA GBR IND PAK ISR PRK'.split(' '));

// Point in polygon over projected rings (even-odd).
const fnRings = g => { const o = topojson.feature(oS, g).geometry; const a = o.type === 'Polygon' ? o.coordinates : o.coordinates.flat();
  // Unwrap rings that cross the antimeridian.
  return a.map(r => { let off = 0, px = null; return r.map(([x, y]) => { if (px !== null) { if (x - px > 1000) off -= W; else if (x - px < -1000) off += W; } px = x; return [x + off, y]; }); }).map(r => { const m = r.reduce((s, q) => s + q[0], 0) / r.length; const k = m < -100 ? W : 0; return k ? r.map(q => [q[0] + k, q[1]]) : r; }); };
const inside = (aRings, x, y) => { let b = false; for (const r of aRings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) b = !b; } return b; };
let iSeed = 20261230; const rnd = () => { iSeed |= 0; iSeed = iSeed + 0x6D2B79F5 | 0; let t = Math.imul(iSeed ^ iSeed >>> 15, 1 | iSeed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

const oCities = JSON.parse(fs.readFileSync('raw/ne_50m_populated_places_simple.geojson', 'utf8')).features.map(f => f.properties);
const mCities = {};
for (const c of oCities) { let s = c.adm0_a3; s = { KOS: 'UNK', SDS: 'SSD', PSX: 'PSE', SAH: 'ESH', SOL: 'SOM', CYN: 'CYP' }[s] || s; s = mMerge[s] || s; (mCities[s] ||= []).push([proj([c.longitude, c.latitude]), Math.max(20000, c.pop_max), c.name, c.adm0cap]); }

const mWc = {}; wc.forEach(c => mWc[c.cca3] = c);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const out = []; let iMissing = [];
for (const g of aGeoms) {
  const id = g.id, grp = aGroups[id], c = mWc[id];
  const members = grp ? grp[1] : [id, ...Object.keys(mMerge).filter(k => mMerge[k] === id)];
  let pop = members.reduce((s, m) => s + (mPopExtra[m] || mPop[m] || 0), 0);
  if (!pop) { iMissing.push(id); continue; }
  const gdp = mGdpExtra[id] || members.reduce((s, m) => s + (mGdp[m] || 0), 0);
  if (!gdp) iMissing.push(id + ':gdp');
  const o = mOwid[id === 'UNK' ? 'OWID_KOS' : id] || {};
  const pc = gdp / pop, rich = clamp((Math.log10(pc) - 2.7) / (4.85 - 2.7), 0, 1);
  const hdi = +o.human_development_index || clamp(0.42 + rich * 0.5, .38, .95);
  const beds = +o.hospital_beds_per_thousand || rich * 4;
  const health = clamp((hdi - .4) / .55 * .72 + clamp(beds / 8, 0, 1) * .18 + rich * .1, .03, 1);
  let temp = mTempFix[id]; const n0 = mAltTemp[id] || c?.name.common; if (temp === undefined) temp = mTemp[n0];
  if (temp === undefined) { iMissing.push(id + ':temp'); temp = 15; }
  const rings = fnRings(g); let best = null, ba = 0;
  const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(a / 2); };
  for (const r of rings) { const a = area(r); if (a > ba) { ba = a; best = r; } }
  const xs = best.map(p => p[0]), ys = best.map(p => p[1]);
  const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const lat = grp ? { XCA: 15, XPA: -14, XIN: -12, XAT: 12 }[id] : c.latlng[0];
  const lonlat = grp ? proj({ XCA: [-61.5, 15], XPA: [179 - 1, -16], XIN: [57.5, -20.2], XAT: [-23.6, 15.1] }[id]) : null;
  // Dots: sampled around real cities, rejected when outside the country.
  const nDots = clamp(Math.round(.9 * Math.pow(pop / 1e6, .78)), pop < 3e5 ? 2 : 3, 300);
  const cities = (mCities[id] || []).slice().sort((a, b) => b[1] - a[1]);
  const wSum = cities.reduce((s, q) => s + Math.pow(q[1], .7), 0), dots = [];
  const size = Math.sqrt(rings.reduce((s, r) => s + area(r), 0)); let gap = Math.min(4.2, size / Math.sqrt(nDots) * .72), tries = 0;
  const place = (x, y) => { if (!inside(rings, x, y)) return; if (dots.some(d => (d[0] - x) ** 2 + (d[1] - y) ** 2 < gap * gap)) return; dots.push([x, y]); };
  cities.slice(0, Math.ceil(nDots * .5)).forEach(q => { if (dots.length < nDots) place(...q[0]); });
  while (dots.length < nDots && tries++ < 60000) {
    if (tries % 500 === 0) gap *= .9;
    if (cities.length && rnd() < .72) { let r = rnd() * wSum, q = cities[0]; for (const k of cities) { r -= Math.pow(k[1], .7); if (r <= 0) { q = k; break; } } const s = clamp(size * .11, 1.5, 16); place(q[0][0] + gauss() * s, q[0][1] + gauss() * s); }
    else { const r = rings[rnd() < .85 ? rings.indexOf(best) : Math.floor(rnd() * rings.length)]; const X = r.map(p => p[0]), Yy = r.map(p => p[1]); const a = Math.min(...X), b = Math.max(...X), e = Math.min(...Yy), f = Math.max(...Yy); if (r === best || area(r) > ba * .1) place(a + rnd() * (b - a), e + rnd() * (f - e)); }
  }
  if (!dots.length) (cities.length ? cities : [[lonlat || best[0]]]).slice(0, 2).forEach(q => dots.push(q[0]));
  // Label anchor: main city cluster, or bbox centre when it falls inside.
  let cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
  if (!inside(rings, cx, cy)) { const m = dots.reduce((s, d) => [s[0] + d[0], s[1] + d[1]], [0, 0]).map(v => v / dots.length); cx = m[0]; cy = m[1]; if (!inside(rings, cx, cy)) { const d = dots.slice().sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy))[0]; [cx, cy] = d; } }
  if (id === 'USA') [cx, cy] = proj([-97, 39]); if (id === 'RUS') [cx, cy] = proj([60, 58]); if (id === 'CAN') [cx, cy] = proj([-105, 56]); if (id === 'FRA') [cx, cy] = proj([2.5, 46.7]); if (id === 'NOR') [cx, cy] = proj([9.5, 61.5]); if (id === 'CHL') [cx, cy] = proj([-71, -33.5]);
  if (lonlat) [cx, cy] = lonlat;
  const sub = grp ? { XCA: 'Caribbean', XPA: 'Pacific', XIN: 'Eastern Africa', XAT: 'Western Africa' }[id] : c.subregion;
  const reg = grp ? { XCA: 'Americas', XPA: 'Oceania', XIN: 'Africa', XAT: 'Africa' }[id] : c.region;
  const area2 = grp ? 8000 : c.area;
  out.push({ id, g, n: mNamesFix[id] || grp?.[0] || c.translations.spa?.common || c.name.common, pop, gdp, rich, hdi, health, temp, arid: aArid[id] || 0, lat, dens: pop / area2, age: +o.median_age || 28, reg, sub, land: grp ? false : c.landlocked, b: grp ? [] : c.borders, nuke: aNuke.has(id) ? 1 : 0, cx, cy, dots, area: size * size, cap: cities.find(q => q[3])?.[0] || cities[0]?.[0] || [cx, cy] });
}
out.sort((a, b) => b.pop - a.pop);
const mIdx = {}; out.forEach((p, i) => mIdx[p.id] = i);
const total = out.reduce((s, p) => s + p.pop, 0);
console.log('countries', out.length, 'total pop', (total / 1e9).toFixed(3), 'missing', iMissing.join(' '), 'dots', out.reduce((s, p) => s + p.dots.length, 0));

// Sea lanes: waypoint graph (lon, lat) and coastal ports attached to it.
const sea = { gibO: [-9, 36], gib: [-5.6, 35.9], medW: [4, 39], medC: [18, 35.5], medE: [30, 33.5], aeg: [25, 37.5], bos: [31.5, 42.5], adr: [17.5, 41.5], suezN: [32.4, 31.6], suezS: [33.5, 27.8], redS: [40.5, 17.5], bab: [44, 12], aden: [52, 13], hormO: [60, 24.5], gulf: [51.5, 27], arab: [66, 16], ind: [76, 6], ceyS: [81, 5], beng: [88, 15], andW: [94, 6.5], mal: [100.8, 3], sing: [104.3, 1.2], scsS: [108, 6], scsN: [115, 17], taiw: [122.5, 21], ecs: [124, 29], yel: [122.5, 35.5], jap: [140.5, 33.5], sojS: [131, 36], sojN: [137.5, 42], kam: [160, 48], npW: [175, 45], npW2: [180, 45], npE2: [-180, 45], npE: [-150, 45], usw: [-126, 40], baja: [-117, 28], mexP: [-106, 18], panP: [-80, 6.5], panA: [-79.7, 10], carW: [-82, 18], carE: [-68, 15.5], gulfM: [-89, 26], flo: [-79.6, 25], use: [-72, 38], nwA: [-55, 43.5], nA: [-32, 47], chW: [-7, 48.8], ch: [0.5, 50.2], nsea: [3.5, 55], bal: [11, 56.8], balE: [20, 57.5], nor: [3, 63], ice: [-18, 62], grl: [-46, 58.5], barents: [34, 71], norN: [14, 69.5], cnA: [-20, 27], dak: [-19.5, 14], gui: [-10, 3], gulfG: [4, 3.5], ang: [9, -9], cape: [15.5, -36], capeE: [31, -34], moz: [42, -18], mdg: [52, -24], kenya: [46, -3], indS: [75, -12], brN: [-46, 3], brE: [-33.5, -8], brS: [-42, -25], plat: [-54, -36.5], horn: [-66, -56.5], hornP: [-77, -52], chl: [-75, -33], per: [-80.5, -10], javaW: [104, -8], java: [112, -5], timor: [124, -10], aruS: [138, -10.3], torr: [146, -11], coral: [155, -20], sydE: [153, -34], bass: [146, -40], perth: [113, -33], nz: [172, -36.5], nzS: [176, -42], png: [152, -6], pacW: [165, -10], fiji: [178, -20], fiji2: [180, -20], fijiE: [-180, -20], poly: [-155, -15], phi: [128, 9], cel: [121, 3], cuba: [-75, 21.5], hud: [-60, 57] };
const lanes = 'gibO-gib gib-medW medW-medC medC-medE medC-aeg aeg-bos medC-adr medE-suezN aeg-medE suezN-suezS suezS-redS redS-bab bab-aden aden-hormO hormO-gulf aden-arab hormO-arab arab-ind ind-ceyS ceyS-beng ceyS-andW beng-andW andW-mal mal-sing sing-scsS scsS-scsN scsN-taiw taiw-ecs ecs-yel ecs-sojS sojS-sojN ecs-jap taiw-jap jap-kam kam-npW npW-npW2 npE2-npE npE-usw usw-baja baja-mexP mexP-panP panP-panA panA-carW panA-carE carW-gulfM gulfM-flo flo-use use-nwA nwA-nA nA-chW chW-ch ch-nsea nsea-bal bal-balE nsea-nor nor-ice nor-norN norN-barents ice-nA ice-grl grl-nwA grl-hud hud-nwA gibO-chW gibO-cnA cnA-dak dak-gui gui-gulfG gulfG-ang ang-cape gui-cape cape-capeE capeE-moz capeE-mdg moz-kenya kenya-aden kenya-ind mdg-indS indS-ceyS mdg-kenya cnA-carE gibO-nA dak-brE dak-brN carE-brN brN-brE brE-brS brS-plat plat-horn horn-hornP hornP-chl chl-per per-panP brS-cape plat-cape sing-java java-timor timor-aruS aruS-torr torr-coral coral-sydE sydE-bass bass-perth perth-javaW javaW-indS javaW-sing perth-mdg coral-fiji sydE-nz nz-nzS nz-fiji torr-png png-pacW pacW-fiji fiji-fiji2 fijiE-poly poly-panP poly-npE scsS-cel cel-phi phi-taiw phi-png java-cel cuba-flo cuba-carE cuba-carW use-cuba gibO-use poly-chl npE-panP'.split(' ').map(s => s.split('-'));
const aN = Object.keys(sea), pos = aN.map(k => proj(sea[k])), adj = aN.map(() => []);
for (const [a, b] of lanes) { const i = aN.indexOf(a), j = aN.indexOf(b); if (i < 0 || j < 0) throw a + b; const d = Math.hypot(pos[i][0] - pos[j][0], pos[i][1] - pos[j][1]); adj[i].push([j, d]); adj[j].push([i, d]); }
// Crossing the antimeridian costs nothing.
for (const [a, b] of [['npW2', 'npE2'], ['fiji2', 'fijiE']]) { const i = aN.indexOf(a), j = aN.indexOf(b); adj[i].push([j, 0.01]); adj[j].push([i, 0.01]); }
const portFix = { ESP: ['medW', 'gibO'], FRA: ['chW', 'medW'], USA: ['use', 'usw', 'gulfM'], CAN: ['nwA', 'usw'], RUS: ['balE', 'sojN', 'bos'], CHN: ['ecs', 'yel', 'scsN'], IND: ['ind', 'beng'], MEX: ['gulfM', 'mexP'], PAN: ['panA', 'panP'], COL: ['carE', 'panP'], EGY: ['suezN'], SAU: ['redS', 'gulf'], ZAF: ['cape', 'capeE'], AUS: ['sydE', 'perth'], GBR: ['ch', 'nsea'], DEU: ['nsea'], TUR: ['aeg', 'bos'], JPN: ['jap'], IDN: ['java'], BRA: ['brS', 'brE'], ARG: ['plat'], GRL: ['grl'], FIN: ['balE'], FJI: ['fiji'], SGP: ['sing'], BHR: ['gulf'], MLT: ['medC'], ISL: ['ice'], XPA: ['fiji'], IRQ: ['gulf'], JOR: ['suezS'], ISR: ['medE'], NOR: ['nor'], ITA: ['medC'], THA: ['scsS'], MYS: ['mal'], NLD: ['nsea'], BEL: ['nsea'], DNK: ['bal'], SWE: ['balE'], MAR: ['gibO'], BIH: ['adr'], SVN: ['adr'], COD: ['ang'], COG: ['ang'], GEO: ['bos'], HND: ['carW'], GTM: ['mexP'], SLV: ['mexP'], NIC: ['carW'], CRI: ['panP'], PER: ['per'], CHL: ['chl'], AZE: [], KAZ: [], TKM: [], UZB: [], PRK: ['yel'], KOR: ['ecs'], PSE: [] };
const inland = new Set('AZE KAZ TKM UZB PSE'.split(' '));
const ports = {};
for (const p of out) {
  if (p.land || inland.has(p.id)) continue;
  if (portFix[p.id]) { ports[p.id] = portFix[p.id].map(k => aN.indexOf(k)); continue; }
  const d = pos.map((q, i) => [Math.hypot(q[0] - p.cx, q[1] - p.cy), i]).sort((a, b) => a[0] - b[0]); ports[p.id] = [d[0][1]];
}
const dist = Array.from({ length: aN.length }, (_, s) => { const D = Array(aN.length).fill(1e9), P = Array(aN.length).fill(-1), Q = new Set(aN.keys()); D[s] = 0; while (Q.size) { let u = -1; for (const q of Q) if (u < 0 || D[q] < D[u]) u = q; Q.delete(u); for (const [v, w] of adj[u]) if (D[u] + w < D[v]) { D[v] = D[u] + w; P[v] = u; } } return [D, P]; });
const seaPath = (a, b) => { let best = null; for (const s of ports[a]) for (const t of ports[b]) if (!best || dist[s][0][t] < best[0]) { best = [dist[s][0][t], s, t]; } const [d, s, t] = best, path = [t]; let k = t; while (k !== s) { k = dist[s][1][k]; if (k < 0) return null; path.push(k); } return [d, path.reverse()]; };
// Gravity model picks the busiest partners of each country.
const gdist = (a, b) => { const r = Math.PI / 180, A = mWc[a.id]?.latlng || [a.lat, a.cx / W * 360 - 180], B = mWc[b.id]?.latlng || [b.lat, b.cx / W * 360 - 180]; return 6371 * Math.acos(clamp(Math.sin(A[0] * r) * Math.sin(B[0] * r) + Math.cos(A[0] * r) * Math.cos(B[0] * r) * Math.cos((A[1] - B[1]) * r), -1, 1)); };
const mass = p => Math.pow(p.gdp / 1e9, .55) * Math.pow(p.pop / 1e6, .12) + 1.5;
const build = (kind) => { const m = new Map(); out.forEach((a, i) => { if (kind === 'sea' && !ports[a.id]) return; const c = out.map((b, j) => { if (i === j || (kind === 'sea' && !ports[b.id])) return null; const d = gdist(a, b); return [mass(a) * mass(b) / Math.pow(Math.max(d, 400), kind === 'sea' ? .55 : .62), j]; }).filter(Boolean).sort((x, y) => y[0] - x[0]); const k = kind === 'sea' ? clamp(Math.round(mass(a) / 9), 2, 7) : clamp(Math.round(mass(a) / 7), 2, 11); c.slice(0, k).forEach(([w, j]) => { const key = i < j ? i + '_' + j : j + '_' + i; m.set(key, Math.max(m.get(key) || 0, w)); }); }); return [...m].map(([k, w]) => [...k.split('_').map(Number), w]).sort((a, b) => b[2] - a[2]); };
const air = build('air'), ships = build('sea');
const nrm = a => { const mx = a[0][2]; return a.map(([i, j, w]) => [i, j, Math.round(Math.max(3, Math.pow(w / mx, .55) * 100))]); };
const aAir = nrm(air), aSea = nrm(ships).map(([i, j, w]) => { const s = seaPath(out[i].id, out[j].id); return s ? [i, j, w, s[1]] : null; }).filter(Boolean);
const landB = []; out.forEach((p, i) => p.b.forEach(b => { b = mMerge[b] || b; const j = mIdx[b]; if (j > i) landB.push([i, j]); }));
console.log('air', aAir.length, 'sea', aSea.length, 'land', landB.length);

// Compact topology: only used arcs, delta encoded at 0.1 units.
const used = new Map(); const reidx = a => { const k = a < 0 ? ~a : a; if (!used.has(k)) used.set(k, used.size); const n = used.get(k); return a < 0 ? ~n : n; };
const geo = out.map(p => { const polys = p.g.type === 'Polygon' ? [p.g.arcs] : p.g.arcs; return polys.flat().map(r => r.map(reidx)); });
const cnt = {}; geo.forEach((rs, i) => rs.forEach(r => r.forEach(a => { const k = a < 0 ? ~a : a; (cnt[k] ||= new Set()).add(i); })));
const arcs = [...used.keys()].map(k => { let px = 0, py = 0; const o = []; oS.arcs[k].forEach(([x, y]) => { const X = Math.round(x * 10), Y = Math.round(y * 10); if (o.length && X === px && Y === py) return; o.push(X - px, Y - py); px = X; py = Y; }); return o.join(','); });
const shared = arcs.map((_, i) => cnt[i].size > 1 ? 1 : 0).join('');
console.log('arcs', arcs.length, 'pts', arcs.reduce((s, a) => s + a.split(',').length / 2, 0));
const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
const lines = out.map((p, i) => JSON.stringify([p.id, p.n, Math.round(p.pop), Math.round(p.gdp / 1e8) / 10, r2(p.rich), r2(p.health), r2(p.hdi), r1(p.temp), p.arid, r1(p.lat), Math.round(p.dens * 10) / 10, Math.round(p.age), p.reg, p.sub, p.nuke, Math.round(p.cx), Math.round(p.cy), Math.round(Math.sqrt(p.area)), Math.round(p.cap[0]), Math.round(p.cap[1]), (ports[p.id] || []).length ? 1 : 0, geo[i], p.dots.map(d => [Math.round((d[0] % W) * 2), Math.round(d[1] * 2)]).flat()]));
const js = `// Generated by tools/gen-datos.mjs. Do not edit by hand.
// Population and GDP: World Bank (latest year available, mostly 2025). HDI, beds, age: Our World in Data.
// Geometry and cities: Natural Earth (public domain) via world-atlas.
const MAP_W = ${W}, MAP_H = ${Math.round(Y0 - mil(-56) * R)};
const RAW_COUNTRIES = [\n${lines.join(',\n')}\n];
const RAW_ARCS = ${JSON.stringify(arcs.join(';'))};
const ARC_SHARED = '${shared}';
const LAND_LINKS = ${JSON.stringify(landB)};
const AIR_LINKS = ${JSON.stringify(aAir)};
const SEA_LINKS = ${JSON.stringify(aSea)};
const SEA_NODES = ${JSON.stringify(pos.map(p => p.map(Math.round)))};
const SEA_NODE_KEYS = ${JSON.stringify(aN)};
`;
fs.writeFileSync('src/datos.js', js); console.log('bytes', js.length);
fs.writeFileSync('raw/check.txt', out.map(p => [p.id, p.n, (p.pop / 1e6).toFixed(2), 'gdp' + Math.round(p.gdp / 1e9), 'r' + r2(p.rich), 'h' + r2(p.health), 't' + r1(p.temp), 'a' + p.arid, 'd' + Math.round(p.dens), 'dots' + p.dots.length, p.sub, (ports[p.id] || []).map(k => aN[k]).join('/')].join(' ')).join('\n'));
