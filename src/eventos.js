// Everything that makes two games different: starting conditions, traits, governments,
// inflection cards, council policies, dated events, random events and headlines.
// All callbacks receive the running game `g`; `c` is a country index into COUNTRIES.

const nm = c => COUNTRIES[c].n;
const inCountry = (g, i, n = .002) => g.aC[i].I > n;
const isFree = (g, i) => g.aC[i].I <= 0 && g.aC[i].D < .5;
const bio = ['virus', 'bacteria', 'hongo'];
const body = ['virus', 'bacteria', 'hongo', 'zombies'];

// ---------- Difficulty: also sets how long a game lasts ----------
const DIFFS = {
  brote:       { sName: 'Brote', sTime: '15-20 min', sDesc: 'El mundo tarda en creérselo. Buena para probar una amenaza nueva.', secDay: .62, spread: 1.42, vig: .76, cure: 2.6, cost: .9, inc: 1.4, policy: 70, target: .82, event: 46, mil: .65, load: 20, proj: 0 },
  epidemia:    { sName: 'Epidemia', sTime: '20-30 min', sDesc: 'Gobiernos despiertos y una respuesta mundial seria.', secDay: .95, spread: 1.08, vig: 1.05, cure: 2.8, cost: 1.02, inc: 1.32, policy: 46, target: .88, event: 46, mil: .95, load: 17, proj: 0 },
  catastrofe:  { sName: 'Catástrofe', sTime: '25-40 min', sDesc: 'El consejo mundial aprende de tus mejoras y los países lanzan proyectos especiales.', secDay: 1.35, spread: .92, vig: 1.4, cure: 2.75, cost: 1.08, inc: 1.36, policy: 34, target: .92, event: 46, mil: 1.15, load: 17, proj: 105 },
  apocalipsis: { sName: 'Apocalipsis', sTime: '30-50 min', sDesc: 'Proyectos especiales sin descanso y respuesta feroz. Sin sinergias no hay final.', secDay: 1.6, spread: .85, vig: 1.68, cure: 1.95, cost: 1.14, inc: 1.4, policy: 26, target: .95, event: 46, mil: 1.22, load: 17, proj: 75 }
};

// ---------- World conditions: two per game ----------
const CONDITIONS = [
  { id: 'lowcost', sIcon: 'commercial-airplane', n: 'Guerra de billetes baratos', d: 'Vuelos a 9 €. Más tráfico aéreo.', eff: { aire: .6 } },
  { id: 'huelga', sIcon: 'stop-sign', n: 'Huelga de controladores', d: 'El tráfico aéreo va a medio gas los primeros 220 días.', run: g => g.mod('aire', -.55, 220) },
  { id: 'calor', sIcon: 'sunrise', n: 'Año más cálido registrado', d: 'Tres grados más en todas partes.', heat: 3 },
  { id: 'volcan', sIcon: 'volcano', n: 'Invierno volcánico', d: 'Una erupción baja la temperatura mundial cinco grados.', heat: -5 },
  { id: 'cicatriz', sIcon: 'stitched-wound', n: 'Mundo escarmentado', d: 'Acaban de salir de otra crisis: reaccionan antes, pero están hartos.', vig: 1.25, eff: { caos: .15 } },
  { id: 'crisis', sIcon: 'cash', n: 'Recesión global', d: 'Menos dinero para investigar y menos paciencia en la calle.', res: .8, eff: { caos: .1 } },
  { id: 'edadoro', sIcon: 'microscope', n: 'Edad de oro científica', d: 'Los laboratorios van un 20 % más rápido, pero dependen de pocos países.', res: 1.2, focus: true },
  { id: 'aranceles', sIcon: 'cargo-crate', n: 'Guerra comercial', d: 'Menos barcos y menos cooperación entre países.', eff: { mar: -.35 }, coop: .7 },
  { id: 'migracion', sIcon: 'walking-boot', n: 'Grandes migraciones', d: 'Las fronteras terrestres están más transitadas que nunca.', eff: { tier: .6 } },
  { id: 'conexion', sIcon: 'satellite-communication', n: 'Internet para todos', d: 'Todo el planeta conectado: las noticias y los bulos llegan antes.', digital: .15, vig: 1.1 },
  { id: 'apagada', sIcon: 'candle-flame', n: 'Red eléctrica frágil', d: 'El orden público se rompe con facilidad.', eff: { caos: .3 } },
  { id: 'solidaria', sIcon: 'shaking-hands', n: 'Tratado de cooperación', d: 'Los países comparten investigación. Atacar a uno solo sirve de menos.', coop: 1.25 },
  { id: 'silencio', sIcon: 'newspaper', n: 'Prensa en horas bajas', d: 'Nadie lee más allá del titular: tardan más en detectarte.', vig: .8 },
  { id: 'megaciudades', sIcon: 'modern-city', n: 'Década de megaciudades', d: 'Los países densos lo son todavía más.', eff: { urb: .35 } },
  { id: 'mercurio', sIcon: 'orbital', n: 'Mercurio retrógrado', d: 'Pasan más cosas raras de lo normal.', events: .6 },
  { id: 'granmundial', sIcon: 'soccer-ball', n: 'Año de Mundial', d: 'Un gran torneo reunirá a medio planeta en un solo país.', cup: true },
  { id: 'despensas', sIcon: 'granary', n: 'Despensas llenas', d: 'La gente puede encerrarse más tiempo: confinamientos más duros.', lock: 1.3 },
  { id: 'militar', sIcon: 'battle-tank', n: 'Rearme mundial', d: 'Los ejércitos son más fuertes y los gobiernos más nerviosos.', mil: 1.25, not: ['idea'] }
];

// ---------- Starting traits: pick one of three ----------
const PERKS = [
  { id: 'arranque', sIcon: 'sprint', n: 'Salida en tromba', d: 'Empiezas con 14 puntos extra.', run: g => g.pts(14) },
  { id: 'discreto', sIcon: 'hidden', n: 'Perfil bajo', d: 'Cuesta más detectarte.', eff: { sig: .16 } },
  { id: 'cosmo', sIcon: 'airplane-departure', n: 'Cosmopolita', d: 'Mejor transmisión por aire y mar.', eff: { aire: .5, mar: .4 }, not: ['alien', 'hongo'] },
  { id: 'nomada', sIcon: 'walking-boot', n: 'Nómada', d: 'Cruzas fronteras terrestres con facilidad.', eff: { tier: .8 } },
  { id: 'termo', sIcon: 'thermometer-hot', n: 'Termófilo', d: 'Te crece el optimismo a 35 °C.', eff: { calor: .5, ver: .15 }, not: ['idea', 'alien'] },
  { id: 'crio', sIcon: 'thermometer-cold', n: 'Criófilo', d: 'El frío te sienta bien.', eff: { frio: .5, inv: .15 }, not: ['idea', 'alien', 'ia'] },
  { id: 'escala', sIcon: 'price-tag', n: 'Economía de escala', d: 'Todas las mejoras cuestan un 12 % menos.', cost: .88 },
  { id: 'carronero', sIcon: 'vulture', n: 'Carroñero', d: 'Los focos que recoges en el mapa valen un 60 % más.', picks: 1.6 },
  { id: 'paciente', sIcon: 'hourglass', n: 'Paciente', d: 'La respuesta mundial va más lenta. Tú también, un poco.', eff: { fren: .25, con: -.08 } },
  { id: 'impaciente', sIcon: 'fire-dash', n: 'Impaciente', d: 'Más contagio desde el primer día, y más visible.', eff: { con: .4, grav: .05 } },
  { id: 'caotico', sIcon: 'explosion-rays', n: 'Caótico', d: 'El orden público se hunde antes y ocurren más sucesos.', eff: { caos: .25 }, events: .8 },
  { id: 'estratega', sIcon: 'chess-knight', n: 'Estratega', d: 'Las acciones cuestan un 30 % menos y se recargan antes.', act: .7 },
  { id: 'coleccion', sIcon: 'jigsaw-piece', n: 'Coleccionista', d: 'Cada sinergia que actives da 7 puntos.', syn: 7 },
  { id: 'gemelos', sIcon: 'two-shadows', n: 'Gemelos', d: 'Empiezas a la vez en un segundo país, al azar.', run: g => { const c = g.choose(i => i !== g.iOrigin, i => COUNTRIES[i].pop); g.seed(c, 4e-6, true); } },
  { id: 'insular', sIcon: 'island', n: 'Lobo de mar', d: 'Las islas no se te resisten.', eff: { mar: .7, muro: .3 }, not: ['alien'] },
  { id: 'cazacerebros', sIcon: 'brain-leak', n: 'Cazacerebros', d: 'La investigación de los países afectados cae un 25 % más.', eff: { fren: .12 }, brain: .25 }
];

// ---------- Governments: every country draws one at random each game ----------
const GOVS = {
  prudente:     { n: 'Prudente', d: 'Cierra pronto y sin dramas.', vig: 1.25, shut: .7, res: 1, lock: 1.1, mil: 1, w: 3 },
  negacionista: { n: 'Negacionista', d: 'Aquí no pasa nada. Tarda muchísimo en actuar.', vig: .45, shut: 1.6, res: .6, lock: .5, mil: 1, w: 3 },
  cientifico:   { n: 'Tecnócrata', d: 'Investiga mucho y escucha a sus expertos.', vig: 1.15, shut: 1, res: 1.4, lock: 1, mil: .9, w: 2 },
  militar:      { n: 'De mano dura', d: 'Resuelve casi todo con el ejército.', vig: 1, shut: .8, res: .8, lock: 1.4, mil: 1.45, w: 2 },
  burocrata:    { n: 'Burocrático', d: 'La medida llegará cuando se firme el formulario 27-B.', vig: .8, shut: 1.35, res: .9, lock: .9, mil: .9, w: 3 },
  hermetico:    { n: 'Hermético', d: 'Cierra fronteras a la primera, pero no avisa a nadie.', vig: .9, shut: .45, res: .8, lock: 1.2, mil: 1.1, w: 2 },
  solidario:    { n: 'Cooperante', d: 'Comparte datos y acelera a los demás.', vig: 1.1, shut: 1.1, res: 1.2, lock: .9, mil: .8, w: 2 },
  austero:      { n: 'Austero', d: 'Hay un euro para laboratorios. Uno.', vig: .9, shut: 1, res: .55, lock: 1, mil: .8, w: 2 },
  festivo:      { n: 'Festivo', d: 'No cancelará las fiestas patronales por esto.', vig: .75, shut: 1.3, res: .9, lock: .55, mil: .9, w: 2 },
  improvisador: { n: 'Improvisador', d: 'Cambia de plan cada lunes. Si es que hay lunes.', vig: 1, shut: 1, res: 1, lock: 1, mil: 1, w: 2, flip: true }
};

// ---------- Inflection cards: drafts of three at key moments ----------
const CARDS = [
  { id: 'hucha', r: 1, sIcon: 'piggy-bank', n: 'Hucha rota', d: '+18 puntos ahora mismo.', run: g => g.pts(18) },
  { id: 'segunda', r: 1, sIcon: 'wave-crest', n: 'Segunda oleada', d: '+45 % de contagio durante 100 días.', run: g => g.mod('con', .45, 100) },
  { id: 'cerebros', r: 1, sIcon: 'brain-leak', n: 'Fuga de cerebros', d: 'El país que más investiga pierde el 70 % de sus laboratorios durante 140 días.', run: g => { const c = g.topResearch(); g.mod('res', -.7, 140, { c }); return `${nm(c)} pierde a sus científicos.`; } },
  { id: 'papel', r: 1, sIcon: 'passport', n: 'Fronteras de papel', d: 'Reabren sus fronteras hasta 14 países, durante 60 días.', run: g => g.reopen(14, 60) },
  { id: 'memoria', r: 1, sIcon: 'pocket-watch', n: 'Memoria corta', d: 'La alerta de todos los países baja un 30 %.', run: g => g.aware(null, -.3, true) },
  { id: 'cumbre', r: 1, sIcon: 'podium', n: 'Cumbre aplazada', d: 'El consejo mundial no aprueba medidas en 120 días.', run: g => { g.iNextPolicy = g.iDay + 120; } },
  { id: 'interes', r: 2, sIcon: 'coins', n: 'Interés compuesto', d: '+25 % de ingresos el resto de la partida.', eff: { adn: .25 } },
  { id: 'rascacielos', r: 1, sIcon: 'modern-city', n: 'Hora punta', d: 'Mucho más contagio en países densos.', eff: { urb: .55 } },
  { id: 'campo', r: 1, sIcon: 'barn', n: 'Pueblo tranquilo', d: 'Mucho más contagio en países poco poblados.', eff: { rur: .6 } },
  { id: 'clima', r: 1, sIcon: 'windmill', n: 'Clima a la carta', d: '+30 % de resistencia a calor, frío y aridez.', eff: { calor: .3, frio: .3, arido: .3 }, not: ['idea', 'alien'] },
  { id: 'todonada', r: 2, sIcon: 'poker-hand', n: 'Todo o nada', d: '+70 % de contagio para siempre. La respuesta mundial avanza un 10 % de golpe.', eff: { con: .7 }, run: g => g.cure(.1) },
  { id: 'filo', r: 2, sIcon: 'pointy-sword', n: 'Doble filo', d: 'Mucha más letalidad y un 20 % menos de contagio.', eff: { let: .012, con: -.2, grav: .1 }, not: ['idea', 'zombies'] },
  { id: 'descuento', r: 1, sIcon: 'price-tag', n: 'Temporada de rebajas', d: 'Las tres próximas mejoras cuestan la mitad.', run: g => { g.iDiscount = 3; } },
  { id: 'regalo', r: 2, sIcon: 'present', n: 'Evolución espontánea', d: 'Consigues gratis una mejora al azar de las disponibles.', run: g => g.freeUpgrade() },
  { id: 'reloj', r: 2, sIcon: 'stopwatch', n: 'Contrarreloj', d: 'Contagio doblado durante 60 días; después, un 15 % menos para siempre.', run: g => { g.mod('con', 1.2, 60); }, eff: { con: -.15 } },
  { id: 'archivo', r: 1, sIcon: 'files', n: 'Copia de seguridad fallida', d: 'La respuesta mundial retrocede un 10 %.', run: g => g.cure(-.1) },
  { id: 'sombra', r: 1, sIcon: 'invisible', n: 'A la sombra', d: 'Mucho más sigilo durante 150 días.', run: g => g.mod('sig', .35, 150) },
  { id: 'domino', r: 2, sIcon: 'domino-tiles', n: 'Efecto dominó', d: 'Cada país que cae en la anarquía contagia desorden a sus vecinos.', flag: 'domino' },
  { id: 'archipielago', r: 1, sIcon: 'island', n: 'Ruta de los archipiélagos', d: 'Aparecen focos en tres islas o países remotos aún libres.', run: g => { let k = 0; for (let t = 0; t < 3; t++) { const c = g.choose(i => isFree(g, i) && COUNTRIES[i].remote, i => 1 + COUNTRIES[i].rich); if (c >= 0) { g.seed(c, 2e-4); k++; } } return k ? `Nuevos focos: ${k}.` : 'No quedaba ninguno libre.'; } },
  { id: 'subasta', r: 1, sIcon: 'gavel', n: 'Patentes en guerra', d: 'La respuesta mundial avanza un 35 % más despacio durante 130 días.', run: g => g.mod('fren', .55, 130) },
  { id: 'estraperlo', r: 1, sIcon: 'cargo-ship', n: 'Contrabando', d: 'Una parte de tu avance ignora las fronteras cerradas.', eff: { muro: .35 } },
  { id: 'rapaz', r: 1, sIcon: 'vulture', n: 'Vista de rapaz', d: 'Los focos del mapa valen el doble.', flag: 'rapaz' },
  { id: 'oficio', r: 2, sIcon: 'spanner', n: 'Oficio', d: 'Las acciones se recargan un 40 % antes y dejan de encarecerse.', flag: 'oficio' },
  { id: 'cisne', r: 3, sIcon: 'swan', n: 'Cisne negro', d: 'Puede salir muy bien o muy mal. Nadie sabe qué hace.', run: g => { const r = g.rnd(); if (r < .28) { g.cure(-.25); return 'Arde el mayor laboratorio del mundo.'; } if (r < .52) { g.pts(45); return 'Un golpe de fortuna: 45 puntos.'; } if (r < .72) { g.orderAll(-.25); return 'Quiebra el sistema bancario. Todo tiembla.'; } if (r < .88) { g.cure(.12); return 'Un estudiante da con la clave. La respuesta avanza.'; } g.aware(null, .3); return 'Alguien filtra tus planes. El mundo entero mira.'; } },
  { id: 'espalda', r: 1, sIcon: 'weight-lifting-up', n: 'Espalda ancha', d: 'Puedes llevar 4 puntos más de carga.', flag: 'espalda' },
  { id: 'eco', r: 3, sIcon: 'echo-ripples', n: 'Eco', d: 'Tus sinergias activas valen un 50 % más.', flag: 'eco' },
  { id: 'metropoli', r: 2, sIcon: 'crowned-skull', n: 'Capital caída', d: 'El país más afectado pierde de golpe el orden y su investigación.', run: g => { const c = g.choose(i => inCountry(g, i, .02), i => g.aC[i].I * COUNTRIES[i].gdp); if (c < 0) return 'Todavía no había ninguno.'; g.order(c, -.6); g.mod('res', -.9, 400, { c }); return `Cae el Gobierno de ${nm(c)}.`; } }
];

// ---------- World council: policies adapt to how you play ----------
const POLICIES = [
  { id: 'aereo', sIcon: 'airplane-arrival', n: 'Controles en aeropuertos', d: 'Moverte por aire se te complica mucho durante 150 días.', days: 150, w: g => 1 + 2.2 * g.S.aire, run: g => g.mod('aire', -.8, 150), not: ['alien', 'zombies', 'hongo'] },
  { id: 'puertos', sIcon: 'harbor-dock', n: 'Inspección de puertos', d: 'Moverte por mar se te complica mucho durante 150 días.', days: 150, w: g => 1 + 2 * g.S.mar, run: g => g.mod('mar', -.8, 150), not: ['alien', 'ia'] },
  { id: 'fronteras', sIcon: 'barbed-wire', n: 'Vallas y patrullas', d: 'Cruzar por tierra cuesta mucho más durante 160 días.', days: 160, w: g => 1 + 1.6 * g.S.tier, run: g => g.mod('tier', -.8, 160) },
  { id: 'higiene', sIcon: 'soap', n: 'Campaña de higiene', d: 'Menos contagio durante 120 días.', days: 120, w: () => 2, run: g => g.mod('con', -.55, 120), only: bio },
  { id: 'cooperacion', sIcon: 'world', n: 'Consorcio científico', d: 'Comparten datos: la respuesta mundial acelera durante 120 días.', days: 120, w: g => 2 + 4 * g.nCure, run: g => g.mod('fren', -.5, 120) },
  { id: 'fondos', sIcon: 'cash', n: 'Fondo de emergencia', d: 'La respuesta avanza un 7 % de golpe.', days: 0, w: g => g.iAlert >= 3 ? 2.5 : .5, run: g => g.cure(.07) },
  { id: 'rastreo', sIcon: 'magnifying-glass', n: 'Rastreo masivo', d: 'Tu sigilo sirve de poco durante 140 días.', days: 140, w: g => .6 + 5 * g.S.sig, run: g => g.mod('sig', -.6, 140) },
  { id: 'marcial', sIcon: 'police-badge', n: 'Ley marcial coordinada', d: 'Se recupera el orden en los países que aún aguantan.', days: 0, w: g => 1 + 3 * g.S.caos, run: g => g.orderAll(.32, i => g.aC[i].o > .3) },
  { id: 'arca', sIcon: 'locked-fortress', n: 'Zonas refugio', d: 'Siete países sin afectar cierran a cal y canto.', days: 0, w: g => g.nDom > .1 ? 2.4 : .3, run: g => { for (let k = 0; k < 7; k++) { const c = g.choose(i => isFree(g, i) && !g.aC[i].fort, i => COUNTRIES[i].remote ? 3 : 1); if (c >= 0) g.fortify(c); } } },
  { id: 'armas', sIcon: 'battle-tank', n: 'Coalición militar', d: 'Los ejércitos golpean mucho más fuerte durante 130 días.', days: 130, w: () => 4, run: g => g.mod('def', -.7, 130), only: ['zombies', 'alien', 'nanobots'] },
  { id: 'aislar', sIcon: 'unplugged', n: 'Desconexión preventiva', d: 'Menos propagación digital durante 110 días.', days: 110, w: () => 4, run: g => g.mod('con', -.58, 110), only: ['ia', 'idea'] },
  { id: 'verifica', sIcon: 'checklist', n: 'Verificadores en directo', d: 'Los convencidos dudan más durante 120 días.', days: 120, w: () => 4, run: g => g.mod('dur', -.7, 120), only: ['idea'] },
  { id: 'recetas', sIcon: 'pill', n: 'Antibióticos de reserva', d: 'Un fármaco nuevo reduce tu resistencia.', days: 0, w: () => 4, run: g => { g.nMeter = Math.max(0, g.nMeter - .22); }, only: ['bacteria'] },
  { id: 'fungicida', sIcon: 'spray', n: 'Fumigación aérea', d: 'Menos contagio en países cálidos y húmedos durante 120 días.', days: 120, w: () => 4, run: g => g.mod('con', -.55, 120), only: ['hongo'] },
  { id: 'pem', sIcon: 'electric', n: 'Pulsos de prueba', d: 'Tu error de copia sube 40 puntos.', days: 0, w: () => 4, run: g => { g.nMeter = Math.min(.99, g.nMeter + .4); }, only: ['nanobots'] },
  { id: 'racion', sIcon: 'granary', n: 'Racionamiento', d: 'Cuesta más provocar caos durante 150 días.', days: 150, w: g => 1 + 2 * g.S.caos, run: g => g.mod('caos', -.55, 150) }
];

// ---------- Dated events: timing matters ----------
const inReg = (...a) => i => a.includes(COUNTRIES[i].reg) || a.includes(COUNTRIES[i].sub) || a.includes(COUNTRIES[i].id);
const CALENDAR = [
  { id: 'lunar', n: 'Año Nuevo Lunar', from: [1, 25], to: [2, 12], where: inReg('CHN', 'VNM', 'KOR', 'SGP', 'TWN', 'MYS'), eff: { con: .4, tier: .5, aire: .4 }, d: 'La mayor migración anual del planeta.' },
  { id: 'carnaval', n: 'Carnaval', from: [2, 8], to: [2, 20], where: inReg('BRA', 'TTO', 'ESP', 'ITA', 'PRT', 'BOL', 'COL'), eff: { con: .45 }, d: 'Multitudes, purpurina y poca distancia.' },
  { id: 'primavera', n: 'Vacaciones de primavera', from: [3, 26], to: [4, 9], where: inReg('Europe', 'North America', 'South America'), eff: { aire: .4, con: .1 }, d: 'Aeropuertos a rebosar.' },
  { id: 'monzon', n: 'Monzón', from: [6, 12], to: [9, 18], where: inReg('Southern Asia'), eff: { con: .18, mar: .4, caos: .15 }, d: 'Inundaciones en el sur de Asia.' },
  { id: 'verano', n: 'Verano en el norte', from: [7, 1], to: [8, 31], where: inReg('Europe', 'North America', 'Eastern Asia'), eff: { aire: .5 }, d: 'Media Europa cambia de playa.' },
  { id: 'huracanes', n: 'Temporada de huracanes', from: [8, 20], to: [10, 20], where: inReg('Caribbean', 'Central America', 'MEX', 'USA'), eff: { caos: .4, con: .1 }, d: 'Evacuaciones y refugios abarrotados.' },
  { id: 'cole', n: 'Vuelta al cole', from: [9, 1], to: [9, 24], where: inReg('Europe', 'North America'), eff: { con: .3 }, d: 'Los niños comparten todo menos los juguetes.' },
  { id: 'onu', n: 'Asamblea de la ONU', from: [9, 16], to: [9, 30], where: inReg('USA'), eff: { aire: 1.2, con: .2 }, d: 'Todas las delegaciones, un solo edificio.' },
  { id: 'dorada', n: 'Semana Dorada', from: [10, 1], to: [10, 9], where: inReg('CHN'), eff: { tier: .8, aire: .6, con: .3 }, d: 'Cientos de millones de viajes en China.' },
  { id: 'viernes', n: 'Viernes Negro', from: [11, 20], to: [12, 2], where: inReg('Europe', 'Americas', 'North America'), eff: { con: .25, mar: .6 }, d: 'Codazos por un televisor.' },
  { id: 'navidad', n: 'Navidad y Nochevieja', from: [12, 16], to: [1, 7], where: inReg('Europe', 'Americas', 'Oceania'), eff: { con: .3, aire: .6 }, d: 'Cenas con gente a la que evitas el resto del año.' },
  { id: 'austral', n: 'Verano austral', from: [1, 8], to: [2, 20], where: i => COUNTRIES[i].lat < -15, eff: { aire: .35, con: .1 }, d: 'Vacaciones en el hemisferio sur.' }
];

// ---------- Headlines ----------
const NEWS_GENERIC = [
  'Un {h} gana la lotería y no sabe dónde gastarla', 'La bolsa sube; nadie sabe por qué, pero sube', 'Estudio: los estudios que empiezan por «estudio» son poco fiables', 'Prohíben los patinetes en {n}; los patinetes no se dan por enterados',
  'Hallan en {n} una carta de 1961 que pedía exactamente lo mismo', 'El gato del Ministerio de {n} cumple nueve años en el cargo', 'Los expertos aconsejan dormir ocho horas y no leer noticias'
];
const NEWS_TENSE = [
  'Colas de seis kilómetros para salir de {n}', '{n} pide a la población que no llame a emergencias para preguntar si hay emergencia', 'Un ministro de {n} se graba cocinando para transmitir calma; se quema', 'Los supermercados de {n} limitan las compras a dos unidades de esperanza',
  '«Está controlado», dice {n} por cuarta vez hoy', 'Cancelada en {n} la feria del optimismo', 'Las aseguradoras recuerdan que el fin del mundo no entra en la póliza básica'
];
const NEWS_DARK = [
  '{n} deja de emitir; queda la carta de ajuste', 'El último autobús de {n} sale sin conductor y sin pasajeros', 'Se busca presidente en {n}; no hace falta experiencia', 'Los semáforos de {n} siguen cambiando para nadie',
  'Este teletipo se redacta solo desde el martes', 'Los pájaros vuelven a {n}; no preguntan', 'La oficina de objetos perdidos de {n} se queda con todo'
];

// ---------- Achievements ----------
const FEATS = [
  { id: 'primera', n: 'Primer final', d: 'Gana una partida.', t: (g, m) => g.bWon },
  { id: 'ocho', n: 'Omnicida', d: 'Gana con las ocho amenazas.', t: (g, m) => THREAT_IDS.every(k => m.wins[k]) },
  { id: 'apoc', n: 'Sin red', d: 'Gana en Apocalipsis.', t: g => g.bWon && g.sDiff === 'apocalipsis' },
  { id: 'rapido', n: 'Con prisa', d: 'Gana en menos de 220 días.', t: g => g.bWon && g.iDay < 220 },
  { id: 'silencio', n: 'De puntillas', d: 'Llega a mil millones de afectados antes de que te detecten.', t: g => g.oStats.stealthPop >= 1e9 },
  { id: 'sinergias', n: 'Química pura', d: 'Activa 6 sinergias en una partida.', t: g => g.aSynOn.length >= 6 },
  { id: 'groenlandia', n: 'Alguien vivía en Groenlandia', d: 'Llega a Groenlandia.', t: g => g.aC[COUNTRY_INDEX.GRL].I + g.aC[COUNTRY_INDEX.GRL].D > 0 },
  { id: 'remontada', n: 'Descuento', d: 'Gana con la respuesta mundial por encima del 90 %.', t: g => g.bWon && g.nCure > .9 },
  { id: 'pacifista', n: 'Nadie salió herido', d: 'Gana con la Idea y menos de un 10 % de irrecuperables.', t: g => g.bWon && g.T === 'idea' && g.nDead < .1 },
  { id: 'remate', n: 'Especialista', d: 'Gana con una especialización completa.', t: g => g.bWon && g.has(g.spec() + '4') },
  { id: 'generalista', n: 'Un poco de todo', d: 'Gana sin elegir especialización.', t: g => g.bWon && !g.spec() },
  { id: 'ligero', n: 'Ligero de equipaje', d: 'Gana con seis mejoras depuradas.', t: g => g.bWon && Object.values(g.mLvl).filter(k => k === 2).length >= 6 },
  { id: 'ahorro', n: 'Minimalista', d: 'Gana con 12 mejoras o menos.', t: g => g.bWon && g.aOwned.length <= 12 },
  { id: 'marte', n: 'Ventanilla', d: 'Súbete a la nave a Marte.', t: g => !!g.bMars },
  { id: 'purga', n: 'Control de calidad', d: 'Gana con nanobots sin sufrir ninguna purga.', t: g => g.bWon && g.T === 'nanobots' && !g.oStats.purges },
  { id: 'negativa', n: 'Mala idea', d: 'Activa una sinergia negativa y gana igualmente.', t: g => g.bWon && g.aSynOn.some(s => isBadSyn(THREATS[g.T].aSyn[s])) },
  { id: 'reto', n: 'Cita diaria', d: 'Completa un reto del día.', t: g => g.bWon && !!g.sDaily },
  { id: 'casi', n: 'Por los pelos', d: 'Pierde con más del 80 % del objetivo cumplido.', t: g => g.bOver && !g.bWon && g.nDom / g.nTarget > .8 },
  { id: 'caras', n: 'Cuatro caras', d: 'Descubre los cuatro finales de una amenaza.', t: (g, m) => THREAT_IDS.some(k => (m.ends?.[k] || []).length >= 4) },
  { id: 'sabotaje', n: 'Obra parada', d: 'Hunde tres proyectos especiales en una partida.', t: g => g.oStats.proj >= 3 },
  { id: 'equipaje', n: 'Equipaje de mano', d: 'Gana en Catástrofe o más sin pasarte nunca de carga.', t: g => g.bWon && ['catastrofe', 'apocalipsis'].includes(g.sDiff) && !g.oStats.over },
  { id: 'bastilla', n: 'Catorce de julio', d: 'Toma los tres bastiones sin sufrir un contraataque.', t: g => !!g.bStormed && !g.oStats.strikes },
  { id: 'veto', n: 'Derecho a veto', d: 'Tumba cinco planes del consejo en una partida.', t: g => g.oStats.dropped >= 5 },
  { id: 'encargos', n: 'Autónomo', d: 'Cumple cinco encargos en una partida.', t: g => g.oStats.goals >= 5 },
  { id: 'rumbos', n: 'Agencia de viajes', d: 'Cumple quince rumbos en una partida.', t: g => g.oStats.aims >= 15 },
  { id: 'carta', n: 'Carta ganadora', d: 'Gana después de jugar tu última carta.', t: g => g.bWon && g.bLast === 2 },
  { id: 'veterano', n: 'Experiencia laboral', d: 'Juega 20 partidas.', t: (g, m) => m.plays >= 20 }
];
const isBadSyn = o => (o.oEff.sig || 0) <= -.2 || (o.oEff.con || 0) < 0 || (o.oEff.adn || 0) < 0 || (o.oEff.err || 0) > 0 || (o.oEff.dur || 0) < 0;
