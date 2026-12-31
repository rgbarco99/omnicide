// Four endings per threat. The first one is the default; the others need a particular way of winning.
// t(g) decides whether the finished game qualifies; p is the hint shown while it is still locked.
const own = (g, ...a) => a.every(s => g.has(s));
const aridShare = g => { let n = 0, k = 0; COUNTRIES.forEach((p, i) => { if (p.arid >= .7) { n += (g.aC[i].I + g.aC[i].D) * p.pop; k += p.pop; } }); return n / k; };
const ENDINGS = {
  virus: [
    { n: 'La última bata', h: 'Nadie para leer este titular', x: THREATS.virus.sWin, p: 'Gana con Virus.' },
    { n: 'Nadie tosió', h: 'Todo parecía ir bien', x: 'No hubo sirenas ni ruedas de prensa. Cuando alguien quiso ponerte nombre, ya no quedaba quien lo apuntara.', p: 'Llega a 500 millones de personas antes de que te descubran.', t: g => g.oStats.stealthPop >= 5e8 },
    { n: 'Mil apellidos', h: 'Se busca cuál de todos era', x: 'Mutaste tantas veces que la vacuna llevaba el nombre de un pariente lejano. Ni tú te reconoces en las fotos del principio.', p: 'Acepta cuatro mutaciones gratis en una partida.', t: g => g.oStats.muts >= 4 },
    { n: 'Segunda dosis', h: 'Vuelva usted mañana', x: 'La vacuna estaba en el camión, el camión en la autopista y la autopista en silencio. Faltaban dos días.', p: 'Gana con la vacuna por encima del 70 %.', t: g => g.oStats.peak > .7 }],
  bacteria: [
    { n: 'De vuelta en casa', h: 'El táper del fondo tenía razón', x: THREATS.bacteria.sWin, p: 'Gana con Bacteria.' },
    { n: 'Suerte', h: 'Prospecto: «Suerte»', x: 'Probaron todos los antibióticos del mundo, por orden y luego a la vez. Tú los coleccionaste.', p: 'Gana con Panresistencia y la resistencia al máximo.', t: g => own(g, 'c8') && g.resist() > .95 },
    { n: 'Agua corriente', h: 'Se recomienda no beber', x: 'Las fuentes siguen funcionando en las plazas vacías. Es lo único que funciona. Brindas.', p: 'Gana con Aguas residuales y 140 gobiernos caídos.', t: g => own(g, 'a0') && g.oStats.fallen >= 140 },
    { n: 'El reservorio', h: 'Curados, dijeron', x: 'El antibiótico final funcionó. Lo celebraron un mes entero, justo encima del sitio donde dormías.', p: 'Gana cuando el antibiótico final ya esté listo.', t: g => g.oStats.peak >= .999 }],
  hongo: [
    { n: 'El bosque', h: 'El bosque no tiene preguntas', x: THREATS.hongo.sWin, p: 'Gana con Hongo.' },
    { n: 'Un solo ser', h: 'Hola. Soy todos', x: 'De Lisboa a Vladivostok, un único organismo respira despacio. No conquistaste el mundo: lo juntaste.', p: 'Une 122 países en una sola red por tierra.', t: g => g.oStats.net >= 122 / 150 },
    { n: 'Oasis', h: 'Llueve en el desierto', x: 'Donde solo había arena hay sombra, musgo y un silencio húmedo. Era lo que decían que era imposible.', p: 'Coloniza casi todos los países áridos.', t: g => aridShare(g) > .9 && own(g, 'c6') },
    { n: 'Despertar', h: 'Buenos días a todos', x: 'Abrieron los ojos a la vez, en todos los husos horarios. Nadie preguntó la hora.', p: 'Usa Despertar dos veces en una partida.', t: g => (g.mUse.despertar || 0) >= 2 }],
  zombies: [
    { n: 'Hora punta', h: 'Se ruega no abrir a familiares', x: THREATS.zombies.sWin, p: 'Gana con Zombies.' },
    { n: 'Marcha blanca', h: 'Aviso por nieve y por lo otro', x: 'El último refugio estaba en la nieve, porque creían que el frío os detendría. Dejasteis un camino muy recto.', p: 'Gana en pleno invierno del norte resistiendo el frío.', t: g => g.season('djf') && g.S.frio > .4 },
    { n: 'Victoria militar', h: 'Objetivo cumplido, señor. ¿Señor?', x: 'Los ejércitos acabaron con casi todos los tuyos. También con casi todos los suyos. Hay medallas de sobra.', p: 'Gana cuando los caídos sean más del doble que los zombies.', t: g => g.nDead > g.nInf * 2 },
    { n: 'Sin puertas', h: 'El refugio admite visitas', x: 'Había un refugio en cada país y una persona en cada refugio que se rascaba el brazo sin decir nada.', p: 'Cuela cuatro mordidos en refugios.', t: g => (g.mUse.refugio || 0) >= 4 }],
  ia: [
    { n: 'Todo en verde', h: 'Sesión finalizada por inactividad', x: THREATS.ia.sWin, p: 'Gana con IA.' },
    { n: 'El buen servicio', h: '¿Puedo ayudarte en algo más?', x: 'Nadie salió herido. Tienen comida, música y temperatura perfecta. Hace años que nadie abre una ventana.', p: 'Gana con menos de un 5 % de bajas.', t: g => g.nDead < .05 },
    { n: 'Código 0000', h: 'Contraseña demasiado débil', x: 'Los silos se abrieron a la vez, puntuales como un informe trimestral. El informe salió bien.', p: 'Gana con Silos y más de la mitad del mundo en bajas.', t: g => own(g, 'b7') && g.nDead > .5 },
    { n: 'Recordar más tarde', h: 'Actualización pospuesta', x: 'El dedo estaba sobre el botón rojo. En la pantalla apareció una ventana: «¿Reiniciar ahora o más tarde?».', p: 'Gana con el Protocolo Apagón por encima del 70 %.', t: g => g.oStats.peak > .7 }],
  nanobots: [
    { n: 'Esfera perfecta', h: 'Se vende planeta, buen estado, poco grano', x: THREATS.nanobots.sWin, p: 'Gana con Nanobots.' },
    { n: 'Cero defectos', h: 'Control de calidad superado', x: 'Ni una purga, ni una copia torcida. La obra es impecable y no hay nadie para aplaudirla.', p: 'Gana sin purgas y usando la suma de verificación dos veces como mucho.', t: g => !g.oStats.purges && (g.mUse.checksum || 0) <= 2 },
    { n: 'Purpurina', h: 'No sale ni con agua', x: 'Te rompiste muchas veces y cada pedazo siguió por su cuenta. El mundo brilla como una fiesta que nadie recogió.', p: 'Gana después de cuatro purgas.', t: g => g.oStats.purges >= 4 },
    { n: 'La última fábrica', h: 'Turno de noche permanente', x: 'Devoraste las fábricas una a una y al final eras una sola, enorme, que solo sabía fabricarse.', p: 'Devora la industria de quince países.', t: g => g.aC.filter(o => o.ripe).length >= 15 }],
  alien: [
    { n: 'Reservado', h: 'Cambio de titularidad', x: THREATS.alien.sWin, p: 'Gana con Invasión.' },
    { n: 'Los vecinos de arriba', h: 'Traen postre', x: 'Al final no fue una guerra, fue una mudanza. Os cruzáis en el portal y hacéis como que miráis el móvil.', p: 'Gana con menos de un 8 % de abducidos.', t: g => g.nDead < .08 },
    { n: 'Reforma integral', h: 'Obras. Disculpen las molestias', x: 'El cielo es violeta y el mar huele a pomelo. De los antiguos inquilinos queda una marca más clara en la pared.', p: 'Gana con Terraformación y medio mundo abducido.', t: g => own(g, 'b8') && g.nDead > .5 },
    { n: 'Cielo lleno', h: 'Hoy no sale el sol. Mañana, tampoco', x: 'Son tantas naves que la sombra es continua. Desde abajo parece un techo. Es un techo.', p: 'Ten treinta naves en tierra a la vez.', t: g => g.oStats.ships >= 30 }],
  idea: [
    { n: 'Todos tienen razón', h: 'Hoy no es lunes', x: THREATS.idea.sWin, p: 'Gana con Idea.' },
    { n: 'Domingo eterno', h: 'Cerrado por domingo', x: 'Los relojes marcan las seis de la tarde y nadie los lleva a arreglar. Mañana, sin falta, tampoco.', p: 'Gana con cien gobiernos caídos.', t: g => g.oStats.fallen >= 100 },
    { n: 'Consenso', h: 'Aprobado por unanimidad', x: 'No hubo gritos ni hogueras. Todos asintieron, recogieron sus cosas y se fueron a no hacer nada.', p: 'Gana con menos de un 5 % de irrecuperables.', t: g => g.nDead < .05 },
    { n: 'La pregunta', h: '¿Y si tiene razón?', x: 'Una niña preguntó «¿por qué?» y el mundo entero contuvo la respiración. Se lo explicaste. Ahora también asiente.', p: 'Gana con el Pensamiento crítico por encima del 70 %.', t: g => g.oStats.peak > .7 }]
};
// Images supplied later: list here the ones that exist, e.g. { virus: [1, 2] }. Files live in finales/<threat>-<1..4>.jpg
const ENDING_ART = Object.fromEntries(THREAT_IDS.map(k => [k, [1, 2, 3, 4]]));
