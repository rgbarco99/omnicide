// World map renderer: two stacked canvases. The back one holds land and city lights and is redrawn
// about ten times per second; the front one holds traffic, effects and collectibles every frame.
const WorldMap = (() => {
  let elBack, elFront, xB, xF, nW = 0, nH = 0, nDpr = 1, oGame = null, sTheme = 'virus', oTh = THEMES.virus, oSprites = {}, oTile = null, iLastBack = 0, bDirty = true, nTime = 0, nShake = 0;
  const oView = { x: MAP_W * .53, y: MAP_H * .45, s: .5 }, oInset = { t: 150, b: 150 };
  let oGoal = null, iSel = -1, fnValid = null, fnHeat = null, aFx = [], aAmb = [], aSmoke = [], nGlitch = 0, bCalm = false, nVx = 0;

  // ---------- Geometry ----------
  const aArcs = RAW_ARCS.split(';').map(s => { const a = s.split(',').map(Number), o = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push(x / 10, y / 10); } return o; });
  const aBox = [];
  const aPaths = COUNTRIES.map(p => { const o = new Path2D(), oBox = [1e9, 1e9, -1e9, -1e9]; aBox.push(oBox); for (const r of p.rings) { let nOff = 0, nPrev = null, bFirst = true; for (const a of r) { const q = aArcs[a < 0 ? ~a : a], n = q.length / 2; for (let k = 0; k < n; k++) { const i = a < 0 ? n - 1 - k : k, X = q[i * 2], Y = q[i * 2 + 1]; if (nPrev !== null) { if (X - nPrev > 1000) nOff -= MAP_W; else if (X - nPrev < -1000) nOff += MAP_W; } nPrev = X; if (X + nOff < oBox[0]) oBox[0] = X + nOff; if (X + nOff > oBox[2]) oBox[2] = X + nOff; if (Y < oBox[1]) oBox[1] = Y; if (Y > oBox[3]) oBox[3] = Y; if (bFirst) { o.moveTo(X + nOff, Y); bFirst = false; } else if (k) o.lineTo(X + nOff, Y); } } o.closePath(); } return o; });
  // City lights with a stable rank, so the threat grows outwards from where it arrived.
  const aDots = []; const aFirst = []; COUNTRIES.forEach((p, i) => { aFirst.push(aDots.length); for (let k = 0; k < p.dots.length; k += 2) aDots.push({ c: i, x: p.dots[k] / 2, y: p.dots[k + 1] / 2, r: 0, j: Math.abs(Math.sin(k * 12.9898 + i * 78.233) * 43758.5453) % 1, n: [] }); p.nDots = p.dots.length / 2; }); aFirst.push(aDots.length);
  { // Nearest neighbours: used to draw mycelium and data links.
    const oGrid = {}; aDots.forEach((d, i) => { (oGrid[(d.x / 24 | 0) + '_' + (d.y / 24 | 0)] ||= []).push(i); });
    aDots.forEach((d, i) => { const a = []; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const k of oGrid[((d.x / 24 | 0) + u) + '_' + ((d.y / 24 | 0) + v)] || []) if (k !== i) { const n = Math.hypot(aDots[k].x - d.x, aDots[k].y - d.y); if (n < 24) a.push([n, k]); } a.sort((p, q) => p[0] - q[0]); d.n = a.slice(0, 2).map(q => q[1]).filter(k => k > i || !aDots[k].n.includes(i)); });
  }
  const mRank = {};
  const rankDots = (c, iFrom) => { const a = aFirst[c], b = aFirst[c + 1]; let nX, nY; if (iFrom >= 0) { const p = COUNTRIES[iFrom]; nX = p.cx; nY = p.cy; } else { const d = aDots[a + Math.floor(Math.random() * (b - a))]; nX = d.x; nY = d.y; } let nBest = 1e9, oE = aDots[a]; for (let i = a; i < b; i++) { const n = Math.hypot(aDots[i].x - nX, aDots[i].y - nY); if (n < nBest) { nBest = n; oE = aDots[i]; } } const aI = []; for (let i = a; i < b; i++) aI.push([Math.hypot(aDots[i].x - oE.x, aDots[i].y - oE.y) * (.75 + aDots[i].j * .6), i]); aI.sort((p, q) => p[0] - q[0]); aI.forEach(([, i], k) => { aDots[i].r = (k + .5) / (b - a); }); mRank[c] = 1; };

  // ---------- Sprites per theme ----------
  const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); return c; };
  const glow = (c, n = .9) => canvas(64, 64, x => { x.fillStyle = rGrad(x, 32, 32, 0, 32, alphaHex(c, n), alphaHex(c, n * .35), alphaHex(c, 0)); x.fillRect(0, 0, 64, 64); });
  const poly = (x, cx, cy, r, n, a = 0) => { x.beginPath(); for (let i = 0; i < n; i++) x.lineTo(cx + r * Math.cos(a + i / n * TAU), cy + r * Math.sin(a + i / n * TAU)); x.closePath(); };
  const HOT = {
    virus: x => { x.strokeStyle = '#ff8d8d'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; x.beginPath(); x.moveTo(24, 24); x.lineTo(24 + Math.cos(a) * 21, 24 + Math.sin(a) * 21); x.stroke(); } disc(x, 24, 24, 14, '#ff2f4a'); disc(x, 20, 19, 5, '#ffb3a8'); },
    bacteria: x => { x.lineCap = 'round'; x.strokeStyle = '#3d1473'; x.lineWidth = 17; x.beginPath(); x.moveTo(13, 24); x.lineTo(35, 24); x.stroke(); x.strokeStyle = '#7a36c9'; x.lineWidth = 11; x.stroke(); },
    hongo: x => { x.fillStyle = '#e9d6ac'; x.fillRect(20, 22, 8, 20); x.fillStyle = '#ff7a26'; x.beginPath(); x.moveTo(4, 25); x.bezierCurveTo(5, 2, 43, 2, 44, 25); x.fill(); disc(x, 17, 16, 3.6, '#fff3d3'); disc(x, 30, 15, 4, '#fff3d3'); },
    zombies: x => { x.fillStyle = '#a00d16'; x.beginPath(); for (let i = 0; i < 22; i++) { const r = i % 2 ? 9 + (i * 7 % 5) : 15 + (i * 13 % 8); x.lineTo(24 + Math.cos(i / 22 * TAU) * r, 24 + Math.sin(i / 22 * TAU) * r); } x.fill(); disc(x, 43, 12, 2.6, '#a00d16'); disc(x, 7, 38, 2, '#a00d16'); },
    ia: x => { x.fillStyle = '#f4ffff'; x.fillRect(13, 13, 22, 22); x.fillStyle = '#ff3b2f'; x.fillRect(19, 19, 10, 10); },
    nanobots: x => { poly(x, 24, 24, 20, 6, .52); x.fillStyle = '#eef3f7'; x.fill(); x.beginPath(); [3, 4, 5].forEach(i => x.lineTo(24 + 20 * Math.cos(.52 + i / 6 * TAU), 24 + 20 * Math.sin(.52 + i / 6 * TAU))); x.lineTo(24, 24); x.fillStyle = '#ffffff'; x.fill(); poly(x, 24, 24, 7, 6, .52); x.fillStyle = '#ff6a13'; x.fill(); },
    alien: x => { x.strokeStyle = '#8dff3a'; x.lineWidth = 3; x.beginPath(); x.arc(24, 24, 18, 0, TAU); x.stroke(); disc(x, 24, 24, 9, '#d6ffb0'); },
    idea: x => { x.fillStyle = '#161213'; x.beginPath(); x.roundRect(3, 6, 42, 29, 11); x.fill(); x.beginPath(); x.moveTo(13, 32); x.lineTo(11, 45); x.lineTo(27, 33); x.fill(); x.fillStyle = '#ff2d87'; x.beginPath(); x.roundRect(7, 10, 34, 21, 8); x.fill(); x.beginPath(); x.moveTo(16, 29); x.lineTo(15, 38); x.lineTo(24, 30); x.fill(); }
  };
  const TILES = {
    virus: (x, n) => { x.strokeStyle = '#ff2f4a66'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, n * .3); x.bezierCurveTo(n * .3, 0, n * .6, n * .7, n, n * .3); x.moveTo(n * .3, 0); x.quadraticCurveTo(n * .4, n * .6, n * .3, n); x.stroke(); },
    bacteria: (x, n) => { x.fillStyle = '#5a1fa844'; [[.2, .2, .13], [.65, .35, .09], [.4, .7, .12], [.85, .8, .08]].forEach(([a, b, r]) => disc(x, a * n, b * n, r * n, '#5a1fa844')); },
    hongo: (x, n) => { x.strokeStyle = '#fff0cd55'; x.lineWidth = 1; x.beginPath(); [[0, .2, 1, .2], [.2, 0, .2, 1], [0, .7, 1, .7], [.7, 0, .7, 1]].forEach(([a, b, c, d], i) => { x.moveTo(a * n, b * n); x.bezierCurveTo((a + .3) * n, (b + .25) * n, (c - .3) * n, (d - .25) * n, c * n, d * n); }); x.stroke(); },
    zombies: (x, n) => { x.strokeStyle = '#a00d1677'; x.lineWidth = 2; x.beginPath(); for (let i = -1; i < 2; i++) { x.moveTo(i * n, n); x.lineTo((i + 1) * n, 0); x.moveTo((i + .5) * n, n); x.lineTo((i + 1.5) * n, 0); } x.stroke(); },
    ia: (x, n) => { x.fillStyle = '#7fe6ef55'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) x.fillRect((i + .3) * n / 4, (j + .3) * n / 4, n / 11, n / 11); },
    nanobots: (x, n) => { x.strokeStyle = '#ffffff55'; x.lineWidth = 1.2; [[0, 0], [n, 0], [0, n], [n, n], [n / 2, n / 2]].forEach(([a, b]) => { poly(x, a, b, n * .33, 6, .52); x.stroke(); }); },
    alien: (x, n) => { x.fillStyle = '#8dff3a38'; for (let i = 0; i < 4; i++) x.fillRect(0, i * n / 4, n, n / 10); },
    idea: (x, n) => { [[0, 0], [n, 0], [0, n], [n, n], [n / 2, n / 2]].forEach(([a, b]) => disc(x, a, b, n * .19, '#ff2d87aa')); }
  };
  const setTheme = s => {
    sTheme = s; oTh = THEMES[s]; const x = canvas(32, 32, q => TILES[s](q, 32)); oTile = null;
    oSprites = { tile: x, hot: canvas(48, 48, HOT[s]), lit: canvas(24, 24, q => { if (oTh.dark) { q.fillStyle = rGrad(q, 12, 12, 0, 12, oTh.lit, alphaHex(oTh.lit, .5), alphaHex(oTh.lit, 0)); q.fillRect(0, 0, 24, 24); } disc(q, 12, 12, oTh.dark ? 4.5 : 5.5, oTh.lit); }), dead: canvas(24, 24, q => { if (s === 'zombies' || s === 'idea') { q.strokeStyle = oTh.dead; q.lineWidth = 3.4; q.lineCap = 'round'; q.beginPath(); q.moveTo(6, 6); q.lineTo(18, 18); q.moveTo(18, 6); q.lineTo(6, 18); q.stroke(); } else disc(q, 12, 12, 5, alphaHex(oTh.dead, .85)); }), imm: canvas(24, 24, q => { disc(q, 12, 12, 7, oTh.imm); disc(q, 12, 12, 3, oTh.dark ? '#ffffff' : oTh.panel); }), halo: glow(oTh.hot, s === 'hongo' ? .26 : s === 'ia' ? .3 : .55), fire: glow(oTh.dark ? '#ffb02e' : '#d2300a', 1), smoke: glow(oTh.dark ? '#9a8f8a' : '#4a4038', .32), pick: null };
    bDirty = true;
  };

  // ---------- View ----------
  const minScale = () => Math.max(nW / MAP_W, .16);
  const maxScale = () => 5;
  const resize = () => { nW = elBack.clientWidth; nH = elBack.clientHeight; nDpr = Math.min(2, window.devicePixelRatio || 1); [elBack, elFront].forEach(c => { c.width = Math.round(nW * nDpr); c.height = Math.round(nH * nDpr); }); clampView(); bDirty = true; };
  const clampView = () => { oView.s = clamp(oView.s, minScale(), maxScale()); const nTop = (nH / 2 - oInset.t) / oView.s, nBot = (nH / 2 - oInset.b) / oView.s, nPad = 60 / oView.s; const nMin = nTop - nPad, nMax = MAP_H - nBot + nPad; oView.y = nMin > nMax ? (nMin + nMax) / 2 : clamp(oView.y, nMin, nMax); oView.x = ((oView.x % MAP_W) + MAP_W) % MAP_W; };
  const home = (bFull) => { const nFree = nH - oInset.t - oInset.b; const s = bFull ? minScale() : clamp(nFree / MAP_H * 1.2, minScale(), 1.2); oGoal = { x: bFull ? MAP_W * .53 : oView.x, y: MAP_H * .465 + (oInset.b - oInset.t) / 2 / s, s }; };
  const focus = (c, nZoom) => { const p = COUNTRIES[c]; const s = clamp(nZoom || clamp(150 / Math.max(14, p.size), .8, 3.2), minScale(), maxScale()); let x = p.cx; if (x - oView.x > MAP_W / 2) x -= MAP_W; if (x - oView.x < -MAP_W / 2) x += MAP_W; oGoal = { x, y: p.cy + (oInset.b - oInset.t) / 2 / s, s }; };
  const toWorld = (px, py) => [oView.x + (px - nW / 2) / oView.s, oView.y + (py - nH / 2) / oView.s];
  const toScreen = (x, y) => { let dx = x - oView.x; if (dx > MAP_W / 2) dx -= MAP_W; if (dx < -MAP_W / 2) dx += MAP_W; return [nW / 2 + dx * oView.s, nH / 2 + (y - oView.y) * oView.s]; };
  const offsets = () => { const a = [], nL = oView.x - nW / 2 / oView.s, nR = oView.x + nW / 2 / oView.s; for (let k = -2; k <= 2; k++) if (k * MAP_W < nR && (k + 1) * MAP_W + 70 > nL) a.push(k * MAP_W); return a; };
  const hit = (px, py) => {
    const [wx, wy] = toWorld(px, py), x = ((wx % MAP_W) + MAP_W) % MAP_W; let iBest = -1, nBest = 20 / oView.s;
    COUNTRIES.forEach((p, i) => { if (p.size < 16) { const n = Math.min(Math.abs(p.cx - x), MAP_W - Math.abs(p.cx - x)), d = Math.hypot(n, p.cy - wy); if (d < Math.min(nBest, Math.max(p.size, 16 / oView.s))) { nBest = d; iBest = i; } } }); if (iBest >= 0) return iBest;
    xF.save(); xF.setTransform(1, 0, 0, 1, 0, 0); let r = -1; for (let i = 0; i < N_COUNTRIES && r < 0; i++) if (xF.isPointInPath(aPaths[i], x, wy) || xF.isPointInPath(aPaths[i], x + MAP_W, wy)) r = i; xF.restore(); if (r >= 0) return r;
    nBest = 22 / oView.s; aDots.forEach(d => { const n = Math.hypot(d.x - x, d.y - wy); if (n < nBest) { nBest = n; r = d.c; } }); return r;
  };
  const pickAt = (px, py) => { if (!oGame) return null; let o = null, nBest = 34; oGame.aPicks.forEach(q => { const [a, b] = pickPos(q), n = Math.hypot(a - px, b - py); if (n < nBest) { nBest = n; o = q; } }); return o; };
  const pickPos = q => { const p = COUNTRIES[q.c], [a, b] = toScreen(p.cx, p.cy); return [a, b - 20 + (bCalm ? 0 : Math.sin(nTime / 420 + q.id) * 3)]; };

  // ---------- Back layer ----------
  const drawBack = () => {
    const x = xB, S = oView.s, g = oGame, nK = nDpr * S; x.setTransform(nDpr, 0, 0, nDpr, 0, 0); x.fillStyle = oTh.bg; x.fillRect(0, 0, nW, nH);
    const aOff = offsets(); const nChaos = g ? g.nChaos : 0;
    if (!oTile) oTile = x.createPattern(oSprites.tile, 'repeat'); const nTile = clamp(.42 / S, .22, .9); oTile.setTransform(new DOMMatrix().scale(nTile));
    const nHW = nW / 2 / S + 12, nHH = nH / 2 / S + 12;
    for (const nOff of aOff) {
      const vx = oView.x - nOff, aVis = []; for (let i = 0; i < N_COUNTRIES; i++) { const q = aBox[i]; if (q[2] > vx - nHW && q[0] < vx + nHW && q[3] > oView.y - nHH && q[1] < oView.y + nHH) aVis.push(i); }
      x.setTransform(nK, 0, 0, nK, nDpr * (nW / 2 - (oView.x - nOff) * S), nDpr * (nH / 2 - oView.y * S)); x.lineJoin = 'round';
      for (const i of aVis) {
        const o = g?.aC[i]; let sFill = oTh.land; if (o) { const nI = Math.pow(o.I, .6); if (nI > .01) sFill = mixHex(oTh.land, oTh.hotLand, nI * .9); if (o.D > .02) sFill = mixHex(sFill, oTh.dead, Math.min(.72, o.D * .8)); if (o.R > .05) sFill = mixHex(sFill, oTh.imm, o.R * .3); }
        if (fnHeat) sFill = mixHex(oTh.land, oTh.hotLand, fnHeat(i));
        if (fnValid) sFill = fnValid(i) ? mixHex(sFill, oTh.accent, .22) : mixHex(sFill, oTh.bg, .62);
        x.fillStyle = sFill; x.fill(aPaths[i], 'evenodd'); if (o && o.I > .02) { x.globalAlpha = Math.min(1, .25 + o.I) * (1 - o.D * .5); x.fillStyle = oTile; x.fill(aPaths[i], 'evenodd'); x.globalAlpha = 1; }
      }
      x.lineWidth = Math.max(.45, .7 / S); x.strokeStyle = oTh.edge; for (const i of aVis) x.stroke(aPaths[i]);
      if (g) { x.strokeStyle = oTh.imm; x.lineWidth = 1.5 / S; x.setLineDash([4 / S, 3 / S]); for (const i of aVis) { const o = g.aC[i]; if (!o.air && !o.land && o.D < .9) x.stroke(aPaths[i]); } x.setLineDash([]); }
      // Network lines between infected cities.
      if (g && (sTheme === 'hongo' || sTheme === 'ia')) { x.strokeStyle = sTheme === 'hongo' ? '#fff0cd' : '#8fe9f1'; x.globalAlpha = sTheme === 'hongo' ? .7 : .55; x.lineWidth = (sTheme === 'hongo' ? .9 : .7) / Math.sqrt(S); x.beginPath(); for (const d of aDots) if (d.st === 1) for (const k of d.n) { const q = aDots[k]; if (q.st !== 1) continue; x.moveTo(d.x, d.y); if (sTheme === 'ia') { x.lineTo(q.x, d.y); x.lineTo(q.x, q.y); } else x.quadraticCurveTo((d.x + q.x) / 2 + (d.j - .5) * 9, (d.y + q.y) / 2 + (q.j - .5) * 9, q.x, q.y); } x.stroke(); x.globalAlpha = 1; }
      drawDots(x, S, g, aVis);
      if (iSel >= 0) { x.strokeStyle = oTh.ink; x.lineWidth = 2.4 / S; x.stroke(aPaths[iSel]); x.strokeStyle = oTh.accent; x.lineWidth = 1.2 / S; x.stroke(aPaths[iSel]); }
    }
    // Night falls as the world goes dark.
    if (nChaos > .2) { x.setTransform(nDpr, 0, 0, nDpr, 0, 0); const q = rGrad(x, nW / 2, nH / 2, Math.min(nW, nH) * .25, Math.max(nW, nH) * .72, alphaHex(oTh.dead, 0), alphaHex(oTh.dead, (nChaos - .2) * .85)); x.fillStyle = q; x.fillRect(0, 0, nW, nH); }
  };
  const drawDots = (x, S, g, aVis) => {
    const nR = clamp(2.1 / Math.pow(S, .45), .95, 4.2), nL = nR * 1.5, nHot = nR * 2.05; const nPulse = nTime / 600; x.globalCompositeOperation = 'source-over';
    for (const i of aVis) {
      const o = g?.aC[i], a = aFirst[i], b = aFirst[i + 1]; let nD = 0, nI = 0, nRm = 0, bOff = false; if (o) { nD = o.D; nI = o.I > 1e-7 ? Math.max(1 / (b - a), Math.pow(o.I, .62) * (1 - o.D)) : 0; nRm = o.R; bOff = o.o < .2; if (nI && !mRank[i]) rankDots(i, -1); }
      for (let k = a; k < b; k++) { const d = aDots[k]; d.st = d.r < nD ? 2 : d.r < nD + nI ? 1 : 1 - d.r < nRm ? 3 : 0; }
      if (nI) { const nH2 = nHot * (sTheme === 'bacteria' ? 3.4 : 3.1); x.globalCompositeOperation = oTh.dark ? 'lighter' : 'multiply'; for (let k = a; k < b; k++) { const d = aDots[k]; if (d.st !== 1) continue; const n = nH2 * (1 + (bCalm ? 0 : .16 * Math.sin(nPulse + d.j * 9))); x.globalAlpha = .8; x.drawImage(oSprites.halo, d.x - n, d.y - n, n * 2, n * 2); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
      for (let k = a; k < b; k++) { const d = aDots[k]; if (d.st === 1) { if (sTheme === 'bacteria') { x.save(); x.translate(d.x, d.y); x.rotate(d.j * 6.3); x.drawImage(oSprites.hot, -nHot, -nHot, nHot * 2, nHot * 2); x.restore(); } else x.drawImage(oSprites.hot, d.x - nHot, d.y - nHot, nHot * 2, nHot * 2); } else if (d.st === 2) { x.globalAlpha = .8; x.drawImage(oSprites.dead, d.x - nL, d.y - nL, nL * 2, nL * 2); x.globalAlpha = 1; } else if (d.st === 3) x.drawImage(oSprites.imm, d.x - nL, d.y - nL, nL * 2, nL * 2); else { if (bOff) x.globalAlpha = Math.sin(nTime / 90 + d.j * 40) > .5 ? .5 : .12; x.drawImage(oSprites.lit, d.x - nL, d.y - nL, nL * 2, nL * 2); x.globalAlpha = 1; } }
    }
  };

  // ---------- Front layer ----------
  const wrapX = (a, b) => b - a > MAP_W / 2 ? b - MAP_W : b - a < -MAP_W / 2 ? b + MAP_W : b;
  const mSea = {}; SEA_LINKS.forEach((q, i) => { mSea[q[0] + '_' + q[1]] = i; });
  const route = (a, b, k) => { // Returns a function t -> [x, y, angle]
    const p = COUNTRIES[a], q = COUNTRIES[b], x0 = p.cx, y0 = p.cy, x1 = wrapX(x0, q.cx), y1 = q.cy;
    if (k === 'sea') { let i = mSea[a + '_' + b], bRev = false; if (i === undefined) { i = mSea[b + '_' + a]; bRev = true; } if (i !== undefined) { const aN = SEA_LINKS[i][3].slice(); if (bRev) aN.reverse(); const aP = [[x0, y0]]; aN.forEach(n => { const [X, Y] = SEA_NODES[n]; const oL = aP[aP.length - 1]; aP.push([wrapX(((oL[0] % MAP_W) + MAP_W) % MAP_W, X) + Math.floor(oL[0] / MAP_W) * MAP_W, Y]); }); const oL = aP[aP.length - 1]; aP.push([wrapX(((oL[0] % MAP_W) + MAP_W) % MAP_W, q.cx) + Math.floor(oL[0] / MAP_W) * MAP_W, y1]); const aLen = [0]; for (let n = 1; n < aP.length; n++) aLen.push(aLen[n - 1] + Math.hypot(aP[n][0] - aP[n - 1][0], aP[n][1] - aP[n - 1][1])); const nT = aLen[aLen.length - 1] || 1; return t => { const n = t * nT; let j = 1; while (j < aLen.length - 1 && aLen[j] < n) j++; const u = (n - aLen[j - 1]) / Math.max(1, aLen[j] - aLen[j - 1]), A = aP[j - 1], B = aP[j]; return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, Math.atan2(B[1] - A[1], B[0] - A[0])]; }; } }
    const d = Math.hypot(x1 - x0, y1 - y0), nUp = k === 'land' ? 0 : Math.min(130, d * .22), mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - nUp; return t => { const u = 1 - t, X = u * u * x0 + 2 * u * t * mx + t * t * x1, Y = u * u * y0 + 2 * u * t * my + t * t * y1; return [X, Y, Math.atan2(2 * u * (my - y0) + 2 * t * (y1 - my), 2 * u * (mx - x0) + 2 * t * (x1 - mx))]; };
  };
  const drawPlane = (x, a, b, nA, s, c) => { x.save(); x.translate(a, b); x.rotate(nA); x.fillStyle = c; x.beginPath(); x.moveTo(s, 0); x.lineTo(-s * .15, -s * .95); x.lineTo(-s * .4, -s * .95); x.lineTo(-s * .1, -s * .16); x.lineTo(-s * .8, -s * .12); x.lineTo(-s, -s * .45); x.lineTo(-s * 1.15, -s * .45); x.lineTo(-s, 0); x.lineTo(-s * 1.15, s * .45); x.lineTo(-s, s * .45); x.lineTo(-s * .8, s * .12); x.lineTo(-s * .1, s * .16); x.lineTo(-s * .4, s * .95); x.lineTo(-s * .15, s * .95); x.fill(); x.restore(); };
  const drawShip = (x, a, b, nA, s, c) => { x.save(); x.translate(a, b); x.rotate(nA); x.fillStyle = c; x.beginPath(); x.moveTo(s * 1.2, 0); x.lineTo(s * .5, -s * .42); x.lineTo(-s, -s * .42); x.lineTo(-s, s * .42); x.lineTo(s * .5, s * .42); x.fill(); x.restore(); };
  const drawSaucer = (x, a, b, s) => { x.fillStyle = '#1a0d4788'; x.beginPath(); x.ellipse(a, b + s * 1.5, s * .8, s * .22, 0, 0, TAU); x.fill(); x.fillStyle = '#bfe9ff'; x.beginPath(); x.ellipse(a, b - s * .12, s * .45, s * .42, 0, Math.PI, 0); x.fill(); x.fillStyle = '#d3dcf0'; x.beginPath(); x.ellipse(a, b, s, s * .3, 0, 0, TAU); x.fill(); x.fillStyle = '#8dff3a'; for (let i = -1; i < 2; i++) { x.beginPath(); x.arc(a + i * s * .5, b + s * .08, s * .1, 0, TAU); x.fill(); } };
  const drawIconAt = (x, sName, cx, cy, n, c) => { const p = (drawIconAt.m ||= {})[sName] ||= new Path2D(ICONS[sName] || ''); x.save(); x.translate(cx - n / 2, cy - n / 2); x.scale(n / 512, n / 512); x.fillStyle = c; x.fill(p); x.restore(); };

  const drawFront = (nDt, nFrac, bRun) => {
    const x = xF, g = oGame, S = oView.s; x.setTransform(nDpr, 0, 0, nDpr, 0, 0); x.clearRect(0, 0, nW, nH); if (!g) return;
    const fnAt = (X, Y) => { let dx = X - oView.x; while (dx > MAP_W / 2) dx -= MAP_W; while (dx < -MAP_W / 2) dx += MAP_W; return [nW / 2 + dx * S, nH / 2 + (Y - oView.y) * S]; }; const fnIn = (a, b, m = 30) => a > -m && a < nW + m && b > -m && b < nH + m;
    // Ordinary traffic: thins out as countries close or fall.
    if (bRun && !bCalm && aAmb.length < 34 * (1 - g.nChaos) && Math.random() < .3) { const bSea = Math.random() < .36, a = bSea ? SEA_LINKS : AIR_LINKS, q = a[Math.floor(Math.pow(Math.random(), 1.6) * a.length)], u = g.aC[q[0]], v = g.aC[q[1]], k = bSea ? 'sea' : 'air'; if (u[k] && v[k] && u.o > .3 && v.o > .3 && u.D < .6) { const bRev = Math.random() < .5, p = route(bRev ? q[1] : q[0], bRev ? q[0] : q[1], k); aAmb.push({ p, k, t: 0, v: k === 'air' ? .16 : .045 }); } }
    aAmb = aAmb.filter(o => { if (bRun) o.t += o.v * nDt / 1000; if (o.t >= 1) return false; const [X, Y, a] = o.p(o.t), [px, py] = fnAt(X, Y); if (fnIn(px, py)) { x.globalAlpha = .62 * Math.min(1, o.t * 8, (1 - o.t) * 8); (o.k === 'air' ? drawPlane : drawShip)(x, px, py, a, o.k === 'air' ? 4.6 : 3.8, oTh.dark ? oTh.lit : oTh.ink); } return true; }); x.globalAlpha = 1;
    // Journeys carrying the threat.
    for (const t of g.aTrips) { t.key ||= t.a + '_' + t.b + '_' + t.k; const p = (g.mRoute ||= new Map()).get(t.key) || route(t.a, t.b, t.k); g.mRoute.set(t.key, p); const n = clamp((g.iDay + nFrac - t.s) / (t.e - t.s), 0, 1); x.strokeStyle = oTh.accent; x.lineWidth = 1.8; x.setLineDash(t.k === 'wind' ? [2, 5] : t.k === 'sea' ? [6, 3] : []); x.globalAlpha = .75; x.beginPath(); let nPrev = null; for (let k = 0; k <= 16; k++) { const q = Math.max(0, n - .45) + (n - Math.max(0, n - .45)) * k / 16, [X, Y] = p(q), [a, b] = fnAt(X, Y); if (nPrev === null || Math.abs(a - nPrev) > nW) x.moveTo(a, b); else x.lineTo(a, b); nPrev = a; } x.stroke(); x.setLineDash([]); x.globalAlpha = 1; const [X, Y, A] = p(n), [a, b] = fnAt(X, Y); if (fnIn(a, b)) { if (g.T === 'alien') drawSaucer(x, a, b, 9); else if (t.k === 'air') drawPlane(x, a, b, A, 8.5, oTh.accent); else if (t.k === 'sea') drawShip(x, a, b, A, 6.5, oTh.accent); else x.drawImage(oSprites.hot, a - 8, b - 8, 16, 16); } }
    if (g.T === 'alien') g.aC.forEach((o, i) => { for (let k = 0; k < Math.min(4, o.ships); k++) { const p = COUNTRIES[i], [a, b] = fnAt(p.cx, p.cy); if (fnIn(a, b)) drawSaucer(x, a + Math.cos(nTime / 1300 + k * 2.1 + i) * (9 + k * 5), b - 9 + Math.sin(nTime / 900 + k * 2.1 + i) * 5, clamp(6 + S * 4, 6, 14)); } });
    if (g.T === 'hongo' && !bCalm) { const nA = g.iWind * Math.PI / 4; x.strokeStyle = '#fff0cd'; x.lineWidth = 1.3; x.lineCap = 'round'; for (let i = 0; i < 26; i++) { const nS = (nTime / 26 + i * 137) % 260, X = (i * 211.7) % (nW + 160) - 80, Y = oInset.t + (i * 97.3) % Math.max(60, nH - oInset.t - oInset.b); const a = X + Math.cos(nA) * (nS - 130), b = Y + Math.sin(nA) * (nS - 130); x.globalAlpha = .3 * Math.sin(nS / 260 * Math.PI); x.beginPath(); x.moveTo(a, b); x.lineTo(a - Math.cos(nA) * 24, b - Math.sin(nA) * 24); x.stroke(); } x.globalAlpha = 1; }
    // Fires and smoke where order has collapsed.
    if (!bCalm && bRun && aSmoke.length < 90 && g.nChaos > .02) for (let q = 0; q < 2; q++) { const d = aDots[Math.floor(Math.random() * aDots.length)], o = g.aC[d.c]; if (o.o < .5 && Math.random() < 1.1 - o.o && o.D < .97) aSmoke.push({ x: d.x, y: d.y, t: 0, l: 1500 + Math.random() * 1700, f: Math.random() < .6 }); }
    aSmoke = aSmoke.filter(o => { o.t += nDt; if (o.t > o.l) return false; const k = o.t / o.l, [a, b] = fnAt(o.x, o.y); if (!fnIn(a, b)) return true; const n = clamp(5 + S * 7, 7, 20); if (o.f) { x.globalCompositeOperation = oTh.dark ? 'lighter' : 'source-over'; x.globalAlpha = (1 - k) * (.55 + .45 * Math.sin(o.t / 45)); x.drawImage(oSprites.fire, a - n * .55, b - n * .55, n * 1.1, n * 1.1); x.globalCompositeOperation = 'source-over'; } const m = n * (1 + k * 1.7); x.globalAlpha = Math.sin(k * Math.PI) * .75; x.drawImage(oSprites.smoke, a - m + k * 11, b - m - k * 30, m * 2, m * 2); return true; }); x.globalAlpha = 1;
    drawFx(x, nDt, fnAt, fnIn, S);
    // Special projects: a framed badge with its progress ring.
    for (const q of g.aProj || []) { const p = COUNTRIES[q.c], [a, b] = fnAt(p.cx, p.cy); if (!fnIn(a, b, 60)) continue; const y = b + 4, r = 17; x.fillStyle = oTh.panel; x.strokeStyle = oTh.imm; x.lineWidth = 2; x.beginPath(); x.roundRect(a - r, y - r, r * 2, r * 2, 8); x.fill(); x.globalAlpha = .4; x.stroke(); x.globalAlpha = 1; x.lineWidth = 4; x.beginPath(); x.arc(a, y, r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(q.p, 0, 1)); x.stroke(); drawIconAt(x, PROJECTS.find(z => z.id === q.id).sIcon, a, y, 25, oTh.imm); }
    // Sponsor of the announced measure, and the strongholds of the last stand.
    const fnBadge = (c, sIc, sCol, n, nOff = 4) => { const p = COUNTRIES[c], [a, b] = fnAt(p.cx, p.cy); if (!fnIn(a, b, 60)) return; const y = b + nOff, r = 17; x.fillStyle = oTh.panel; x.strokeStyle = sCol; x.lineWidth = 2; x.beginPath(); x.roundRect(a - r, y - r, r * 2, r * 2, 8); x.fill(); x.globalAlpha = .4; x.stroke(); x.globalAlpha = 1; x.lineWidth = 4; x.beginPath(); x.arc(a, y, r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(n, 0, 1)); x.stroke(); drawIconAt(x, sIc, a, y, 24, sCol); };
    if (g.oPlan?.c >= 0 && !g.aProj?.some(q => q.c === g.oPlan.c)) fnBadge(g.oPlan.c, POLICIES.find(z => z.id === g.oPlan.id).sIcon, oTh.imm, 1 - clamp((g.oPlan.d - g.iDay - nFrac) / Math.max(1, g.oPlan.d - g.oPlan.s), 0, 1));
    for (const q of g.aBast || []) if (q.h > 0) fnBadge(q.c, BASTIONS[q.k].sIcon, oTh.ink, q.h);
    // Course: a dashed line that runs towards the target.
    if (g.iAimC >= 0 && !g.aC[g.iAimC].was && !g.aBast?.length) {
      const c = g.iAimC, p = COUNTRIES[c]; if (!g.oAimSrc || g.oAimSrc.c !== c || g.iDay - g.oAimSrc.d > 5) { const o = g.aimSource(); g.oAimSrc = { c, d: g.iDay, p: o ? route(o.a, c, o.k) : null }; }
      const [a, b] = fnAt(p.cx, p.cy), q = g.oAimSrc.p; x.strokeStyle = oTh.accent; x.lineCap = 'round';
      if (q) { x.lineWidth = 2.6; x.setLineDash([2, 8]); x.lineDashOffset = bCalm ? 0 : -nTime / 45; x.globalAlpha = .9; x.beginPath(); let nPrev = null; for (let k = 0; k <= 30; k++) { const [X, Y] = q(k / 30), [u, v] = fnAt(X, Y); if (nPrev === null || Math.abs(u - nPrev) > nW) x.moveTo(u, v); else x.lineTo(u, v); nPrev = u; } x.stroke(); x.setLineDash([]); x.lineDashOffset = 0; }
      if (fnIn(a, b, 40)) { const r = 13 + (bCalm ? 0 : 2 * Math.sin(nTime / 260)); x.globalAlpha = 1; x.lineWidth = 5; x.strokeStyle = oTh.panel; x.beginPath(); x.arc(a, b, r, 0, TAU); x.stroke(); x.lineWidth = 2.6; x.strokeStyle = oTh.accent; x.beginPath(); x.arc(a, b, r, 0, TAU); x.stroke(); for (let k = 0; k < 4; k++) { const n = k * TAU / 4; x.beginPath(); x.moveTo(a + Math.cos(n) * (r - 5), b + Math.sin(n) * (r - 5)); x.lineTo(a + Math.cos(n) * (r + 6), b + Math.sin(n) * (r + 6)); x.stroke(); } } x.globalAlpha = 1; x.lineCap = 'butt';
    }
    // Collectibles.
    for (const q of g.aPicks) { const [a, b] = pickPos(q); if (!fnIn(a, b, 50)) continue; const nLeft = q.u - g.iDay, bLab = q.k === 'lab', r = 15; if (nLeft < 5 && Math.sin(nTime / 90) > .3) x.globalAlpha = .45; x.fillStyle = oTh.dark ? '#00000066' : '#00000033'; x.beginPath(); x.ellipse(a, b + 24, 9, 3, 0, 0, TAU); x.fill(); x.fillStyle = bLab ? oTh.imm : oTh.accent; x.strokeStyle = oTh.panel; x.lineWidth = 3; x.beginPath(); x.moveTo(a, b + 23); x.quadraticCurveTo(a - r * .9, b + r, a - r, b); x.arc(a, b, r, Math.PI, 0); x.quadraticCurveTo(a + r * .9, b + r, a, b + 23); x.stroke(); x.fill(); drawIconAt(x, bLab ? 'erlenmeyer' : THREATS[g.T].sIcon, a, b, 20, bLab ? '#ffffff' : oTh.onAccent); x.globalAlpha = 1; }
    if (nGlitch > 0) { nGlitch -= nDt; for (let k = 0; k < 5; k++) { const y = Math.random() * nH, h = 6 + Math.random() * 26, d = (Math.random() - .5) * 34; x.drawImage(elBack, 0, y * nDpr, nW * nDpr, h * nDpr, d, y, nW, h); } }
  };
  const drawFx = (x, nDt, fnAt, fnIn, S) => {
    aFx = aFx.filter(o => {
      o.t += nDt; const k = o.t / o.l; if (k >= 1) return false; if (o.t < 0) return true; const p = COUNTRIES[o.c], [a, b] = o.c >= 0 ? fnAt(p.cx, p.cy) : [nW / 2, nH / 2], R = clamp((p?.size || 40) * S * .55, 16, 150); const e = 1 - Math.pow(1 - k, 3); x.globalAlpha = 1 - k;
      if (['new', 'hit', 'purge', 'aim', 'bast'].includes(o.k)) { x.strokeStyle = o.k === 'purge' ? oTh.imm : oTh.accent; x.lineWidth = 3.4 * (1 - k); for (const q of [0, .35]) { const n = clamp(e - q, 0, 1); if (n > 0) { x.beginPath(); if (oTh.shape === 'hex') poly(x, a, b, R * n, 6, .52); else if (oTh.shape === 'square') x.rect(a - R * n, b - R * n, R * n * 2, R * n * 2); else x.arc(a, b, R * n, 0, TAU); x.stroke(); } } }
      if (o.k === 'close') { x.strokeStyle = oTh.imm; x.lineWidth = 2.5; x.beginPath(); x.arc(a, b, R * (1.4 - .5 * e), 0, TAU); x.stroke(); }
      if (o.k === 'fall') { x.fillStyle = oTh.accent; for (let i = 0; i < 12; i++) { const n = i / 12 * TAU + o.c, d = R * e * (.6 + (i % 3) * .3); x.fillRect(a + Math.cos(n) * d - 2, b + Math.sin(n) * d - 2, 4, 4); } }
      if (o.k === 'nuke') { x.fillStyle = '#ffffff'; x.globalAlpha = Math.max(0, 1 - k * 5) * .9; x.fillRect(0, 0, nW, nH); x.globalAlpha = 1 - k; x.strokeStyle = '#ffd9a0'; x.lineWidth = 9 * (1 - k); x.beginPath(); x.arc(a, b, 210 * e, 0, TAU); x.stroke(); const n = 74 * Math.min(1, e * 1.2); drawIconAt(x, 'mushroom-cloud', a, b - n * .42, n, '#ff9a3d'); }
      if (o.k === 'beam') { const n = (1 - k) * 20 + 2; const q = x.createLinearGradient(a - n, 0, a + n, 0); q.addColorStop(0, '#8dff3a00'); q.addColorStop(.5, '#eaffd2'); q.addColorStop(1, '#8dff3a00'); x.fillStyle = q; x.fillRect(a - n, 0, n * 2, b); x.strokeStyle = '#8dff3a'; x.lineWidth = 3; x.beginPath(); x.ellipse(a, b, R * e, R * e * .5, 0, 0, TAU); x.stroke(); }
      if (o.k === 'land') { x.globalAlpha = 1; drawSaucer(x, a + (1 - e) * 60, b - 9 - (1 - e) * 260, 12 + 10 * (1 - e)); }
      if (o.k === 'cured') { x.strokeStyle = oTh.imm; x.lineWidth = 22 * (1 - k); x.beginPath(); x.arc(nW / 2, nH / 2, Math.max(nW, nH) * e, 0, TAU); x.stroke(); }
      if (o.k === 'txt') { x.fillStyle = oTh.panel; x.strokeStyle = oTh.panel; x.lineWidth = 5; x.lineJoin = 'round'; x.font = "800 17px 'Sofia Sans', system-ui, sans-serif"; x.textAlign = 'center'; x.globalAlpha = Math.min(1, (1 - k) * 2); x.strokeText(o.s, o.x, o.y - 34 * e); x.fillStyle = oTh.ink; x.fillText(o.s, o.x, o.y - 34 * e); }
      x.globalAlpha = 1; return true;
    });
  };

  // ---------- Public ----------
  const effect = (k, c = -1, oMore = {}) => { const nL = { new: 1500, hit: 1300, close: 1100, fall: 1000, nuke: 3200, beam: 1500, land: 1200, cured: 2600, purge: 900, aim: 1600, bast: 1600, txt: 1200 }[k]; if (k === 'shake') nShake = 460; if (k === 'nuke') nShake = 1100; if (nL && aFx.length < 80) aFx.push({ k, c, t: oMore.d ? -oMore.d : 0, l: nL, ...oMore }); if (k === 'new' && c >= 0) rankDots(c, oMore.from ?? -1); };
  const frame = (nNow, nDt, nFrac, bRun) => {
    nTime = nNow; if (!nW) return; if (oGoal) { const k = bCalm ? 1 : 1 - Math.pow(.0016, nDt / 1000); oView.x += (oGoal.x - oView.x) * k; oView.y += (oGoal.y - oView.y) * k; oView.s *= Math.pow(oGoal.s / oView.s, k); if (Math.abs(oGoal.x - oView.x) * oView.s < .6 && Math.abs(oGoal.y - oView.y) * oView.s < .6 && Math.abs(oGoal.s / oView.s - 1) < .004) oGoal = null; const bG = oGoal; clampView(); if (bG && oGoal) { while (oGoal.x - oView.x > MAP_W / 2) oGoal.x -= MAP_W; while (oGoal.x - oView.x < -MAP_W / 2) oGoal.x += MAP_W; } bDirty = true; }
    else if (Math.abs(nVx) > .02) { oView.x -= nVx * nDt / oView.s; nVx *= Math.pow(.004, nDt / 1000); clampView(); bDirty = true; }
    if (oGame && !bCalm && bRun && oGame.nChaos > .5 && nGlitch <= 0 && Math.random() < nDt / 1000 * (oGame.nChaos - .4) * .5) nGlitch = 170;
    if (bDirty || nNow - iLastBack > (bRun ? 110 : 200)) { drawBack(); iLastBack = nNow; bDirty = false; }
    drawFront(nDt, nFrac, bRun);
    if (nShake > 0 && !bCalm) { nShake -= nDt; const n = Math.max(0, nShake / 90); elBack.parentNode.style.transform = nShake > 0 ? `translate(${(Math.random() - .5) * n}px,${(Math.random() - .5) * n}px)` : ''; }
  };
  const init = (a, b) => {
    elBack = a; elFront = b; xB = a.getContext('2d', { alpha: false }); xF = b.getContext('2d'); resize(); window.addEventListener('resize', resize);
    // Gestures: one finger pans, two fingers zoom, a short tap selects.
    const mP = new Map(); let nMoved = 0, nStart = 0, nDist = 0, nLastT = 0;
    b.addEventListener('pointerdown', e => { b.setPointerCapture?.(e.pointerId); mP.set(e.pointerId, [e.clientX, e.clientY]); oGoal = null; nVx = 0; if (mP.size === 1) { nMoved = 0; nStart = performance.now(); } if (mP.size === 2) { const [p, q] = [...mP.values()]; nDist = Math.hypot(p[0] - q[0], p[1] - q[1]); nMoved = 99; } });
    b.addEventListener('pointermove', e => { const o = mP.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; mP.set(e.pointerId, [e.clientX, e.clientY]); if (mP.size === 1) { nMoved += Math.abs(dx) + Math.abs(dy); if (nMoved > 7) { oView.x -= dx / oView.s; oView.y -= dy / oView.s; const t = performance.now(); nVx = nVx * .6 + .4 * dx / Math.max(8, t - nLastT); nLastT = t; clampView(); bDirty = true; } } else if (mP.size === 2) { const [p, q] = [...mP.values()], n = Math.hypot(p[0] - q[0], p[1] - q[1]); zoomAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, n / Math.max(1, nDist)); nDist = n; oView.x -= dx / 2 / oView.s; oView.y -= dy / 2 / oView.s; clampView(); } });
    const fnUp = e => { if (!mP.delete(e.pointerId)) return; if (performance.now() - nLastT > 60) nVx = 0; if (nMoved <= 7 && performance.now() - nStart < 600 && e.type === 'pointerup') fnTap(e.clientX, e.clientY); };
    b.addEventListener('pointerup', fnUp); b.addEventListener('pointercancel', fnUp); b.addEventListener('wheel', e => { e.preventDefault(); oGoal = null; zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .0016)); }, { passive: false });
  };
  const zoomAt = (px, py, k) => { const [a, b] = toWorld(px, py); oView.s = clamp(oView.s * k, minScale(), maxScale()); oView.x = a - (px - nW / 2) / oView.s; oView.y = b - (py - nH / 2) / oView.s; clampView(); bDirty = true; };
  let fnTap = () => {};
  return {
    init, setTheme, resize, frame, focus, home, effect, hit, pickAt, pickPos, zoomAt, view: oView,
    setGame: g => { oGame = g; aFx = []; aAmb = []; aSmoke = []; for (const k in mRank) delete mRank[k]; aDots.forEach(d => { d.st = 0; }); elBack && (elBack.parentNode.style.transform = ''); bDirty = true; },
    select: i => { iSel = i; bDirty = true; }, targets: fn => { fnValid = fn; bDirty = true; }, heat: fn => { fnHeat = fn; bDirty = true; }, onTap: fn => { fnTap = fn; }, inset: (t, b) => { oInset.t = t; oInset.b = b; clampView(); bDirty = true; }, calm: b => { bCalm = b; }, dirty: () => { bDirty = true; },
    text: (s, a, b) => effect('txt', -1, { s, x: a, y: b })
  };
})();
