// Upgrade expansion. Each base branch grows by three upgrades (ids 9, 10 and 11) and every threat gets
// three specialisations (branches d, e and f). A game can follow only one of them, and its last
// upgrade changes a rule of the game through a flag.
// A specialisation is a commitment, so its upgrades hit harder than their cost suggests.
const SPEC_POWER = 1.5;
const spec = (sName, sIcon, sDesc, sFlag, aUp) => { aUp.forEach(({ oEff: o }) => { for (const k in o) if (k === 'grav') o[k] = +(o[k] * .5).toFixed(3); else if ((k === 'err' ? o[k] < 0 : o[k] > 0)) o[k] = +(o[k] * SPEC_POWER).toFixed(k === 'let' ? 4 : 2); }); return { sName, sIcon, sDesc, sFlag, aUp }; };
const pc = n => `${Math.round(n)}\u00A0%`;
const f1 = n => n.toLocaleString('es-ES', { maximumFractionDigits: 1 }), f2 = n => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
// Rule of each specialisation. It works at half strength from the first upgrade and in full with the last one,
// and it feeds on one stat of the build: from 60 % of its strength without it to 140 % with plenty of it.
const RULE_FUEL = { latente: 'sig', oleadas: 'con', muerte: 'let', bastion: 'fren', derrumbe: 'caos', gimnasio: 'atb', pina: 'red', cadena: 'viento', olvido: 'sig', legion: 'def', segunda: 'fren', botin: 'adn', terror: 'caos', desborde: 'con' };
const RULES = {
  latente: k => `Mientras no te descubran, creces un ${pc(50 * k)} más. Después, el mundo se alarma un ${pc(30 * k)} más despacio.`,
  oleadas: k => `Cada 70 días llega una oleada: 16 días creciendo un ${pc(90 * k)} más. La primera, al empezar.`,
  muerte: k => `Cada baja te da un ${pc(120 * k)} más de puntos, y los cadáveres siguen contagiando.`,
  bastion: (k, t) => `Cuando completen ${t.sCureArt}, tus ${Math.max(1, Math.round(12 * k))} países con más casos resistirán 170 días.`,
  derrumbe: k => `En los países sin Gobierno creces un ${pc(80 * k)} más. Cada uno que cae te da ${f1(k * 4)} puntos y hace retroceder la respuesta un ${f1(k)}\u00A0%.`,
  gimnasio: k => `Tu resistencia aprende un ${pc(150 * k)} más rápido y te hace crecer: hasta un ${pc(45 * k)} más.`,
  pina: k => `Un país con tres o más vecinos tuyos crece un ${pc(90 * k)} más.`,
  cadena: k => `Cada país nuevo tiene un ${pc(Math.min(100, 80 * k))} de probabilidades de contagiar enseguida a un vecino libre.`,
  olvido: k => `Los países olvidan: su alerta se desinfla un ${f2(.45 * k)}\u00A0% cada día.`,
  legion: k => `Los ejércitos rinden un ${pc(60 * k)} menos en países con dos o más vecinos tuyos.`,
  segunda: (k, t) => `La primera vez que completen ${t.sCureArt}, volverá al ${pc(100 - 35 * k)}.`,
  botin: k => `Ganas puntos por la riqueza que controlas: hasta ${f1(.9 * k)} al día.`,
  terror: k => `Cuanta más alerta hay en un país, más deprisa se hunde su orden: hasta un ${f2(.26 * k)}\u00A0% extra al día.`,
  desborde: k => `Tu crecimiento explosivo satura a los laboratorios un ${pc(100 * k)} más.`
};
const CURE_ART = { virus: 'la vacuna', bacteria: 'el antibiótico final', hongo: 'el antifúngico', zombies: 'el suero', ia: 'el protocolo Apagón', nanobots: 'el pulso electromagnético', alien: 'el cañón orbital', idea: 'el pensamiento crítico' };
const extend = (sId, oUp, aSpecs, aSyn) => { const t = THREATS[sId]; 'abc'.split('').forEach((b, i) => t.aBranches[i].aUp.push(...oUp[b])); t.aSpecs = aSpecs; t.sCureArt = CURE_ART[sId]; t.aSyn.push(...aSyn); };

extend('virus', {
  a: [up('commercial-airplane', 'Escalas largas', 'Nueve horas en una terminal con una sola tienda abierta.', { con: .15, aire: .6, mar: .3 }),
    up('school-bag', 'Guarderías', 'Todo pasa por la boca, incluido el juguete del vecino.', { con: .35, joven: .4, urb: .15 }),
    up('soccer-field', 'Grandes aforos', 'Setenta mil gargantas cantando a la vez.', { con: .3, urb: .4, ver: .25, grav: .03 })],
  b: [up('human-ear', 'Zumbido de oídos', 'Nadie oye los avisos por megafonía.', { caos: .2, fren: .08, grav: .05 }),
    up('ribcage', 'Miocarditis', 'El corazón se salta un compás. Luego, la canción entera.', { let: .008, grav: .18 }),
    up('night-vision', 'Sonambulismo', 'Salen de noche, contagian y no recuerdan nada.', { con: .3, caos: .2, sig: .08, grav: .1 })],
  c: [up('double-dragon', 'Doble envoltura', 'Quitas una y debajo hay otra.', { rico: .2, fren: .15 }),
    up('family-tree', 'Linajes paralelos', 'Tres familias que no se hablan y no se parecen.', { fren: .3, drift: .4 }),
    up('sleepy', 'Latencia nerviosa', 'Se queda a vivir en un nervio y vuelve cuando quiere.', { sig: .2, fren: .2, frio: .15, calor: .15 })]
}, [
  spec('Fantasma', 'ghost', 'Nadie sabe que existes hasta que ya da igual.', 'latente', [
    up('ghost', 'Sin rastro', 'Los análisis salen perfectos.', { sig: .18 }), up('domino-mask', 'Cuadro de alergia', '«Será el polen». En enero.', { sig: .12, con: .15 }), up('paper-plane', 'Contagio educado', 'Se cubre la boca y te mira a los ojos.', { con: .3, aire: .3 }), up('cancel', 'Falso negativo', 'La prueba dice que no. La prueba miente.', { sig: .15, fren: .25 }), up('invisible-face', 'Nunca estuvo aquí', 'El primer informe se titula «¿Qué ha sido eso?».', { sig: .2, con: .35 })]),
  spec('Tormenta', 'lightning-storm', 'Todo a la vez, en todas partes y ahora.', 'oleadas', [
    up('fire-dash', 'Replicación rápida', 'Mil copias en lo que tarda un café.', { con: .35, grav: .02 }), up('crossed-air-flows', 'Aire acondicionado', 'Una planta entera, por el conducto.', { urb: .4, con: .15 }), up('subway-train', 'Hora punta global', 'Los siete mil millones cogen el mismo metro.', { con: .25, tier: .5, aire: .4 }), up('wave-crest', 'Picos encadenados', 'La tercera ola se sube encima de la segunda.', { con: .45, caos: .15 }), up('lightning-frequency', 'Tormenta perfecta', 'Los laboratorios no dan abasto ni para contar.', { con: .5, fren: .25 })]),
  spec('Verdugo', 'grim-reaper', 'Menos víctimas, pero ninguna se va.', 'muerte', [
    up('scythe', 'Afinidad pulmonar', 'Va directo a donde duele.', { con: .22, rico: .1 }), up('droplets', 'Coagulopatía', 'La sangre no sabe si correr o quedarse.', { let: .006, fren: .12, grav: .08 }), up('hospital-cross', 'Resistente al soporte', 'El respirador ayuda, pero a ti.', { rico: .4, con: .15 }), up('tombstone', 'Caída en 48 horas', 'El lunes bien; el miércoles, esquela.', { let: .012, caos: .25, fren: .15, grav: .14 }), up('grim-reaper', 'Segador', 'Trabaja por cuenta propia.', { let: .02, caos: .35, fren: .3, grav: .16 })])
], [
  syn(['a9', 'd1'], 'Nada que declarar', 'Escalas largas + Cuadro de alergia: estornuda en doce países y nadie lo apunta.', { aire: .8, sig: .08 }),
  syn(['a10', 'c10'], 'Vuelta a empezar', 'Guarderías + Linajes paralelos: cada septiembre, un catarro distinto.', { con: .3, fren: .2 }),
  syn(['b11', 'c11'], 'Turno de madrugada', 'Sonambulismo + Latencia nerviosa: se levantan justo cuando toca.', { con: .3, caos: .15 }),
  syn(['b10', 'f1'], 'Sin pulso', 'Miocarditis + Coagulopatía: fallan la bomba y la tubería.', { let: .01 }),
  syn(['a11', 'e1'], 'Pabellón cubierto', 'Grandes aforos + Aire acondicionado: canta uno, tose el estadio.', { con: .4, urb: .3 })]);

extend('bacteria', {
  a: [up('swimfins', 'Piscinas públicas', 'El cloro es una sugerencia.', { con: .25, ver: .4, urb: .15 }),
    up('milk-carton', 'Lácteos sin control', 'Leche fresca, demasiado viva.', { con: .3, rur: .35, mar: .3 }),
    up('banknote', 'Billetes', 'Pasa por más manos que nadie.', { con: .35, tier: .4, pobre: .2 })],
  b: [up('skeletal-hand', 'Artritis infecciosa', 'Nadie puede abrir el frasco de pastillas.', { caos: .15, fren: .1, grav: .06 }),
    up('kidneys', 'Fallo renal', 'La diálisis tiene lista de espera.', { let: .009, grav: .16 }),
    up('gooey-daemon', 'Gangrena gaseosa', 'Huele tanto que evacúan solos.', { let: .006, caos: .3, grav: .2 })],
  c: [up('test-tubes', 'Dormancia química', 'Se hace la muerta hasta que pasa el tratamiento.', { atb: .15, sig: .1 }),
    up('triple-gate', 'Triple membrana', 'Tres puertas y ningún timbre.', { atb: .22, rico: .15, calor: .15 }),
    up('hive', 'Colonia satélite', 'Si cae la capital, manda la provincia.', { fren: .25, atb: .12, arido: .2 })]
}, [
  spec('Reservorio', 'nested-hexagons', 'Puedes perder el mundo: ya tienes dónde volver.', 'bastion', [
    up('nested-hexagons', 'Bolsas latentes', 'En el fondo de un pozo, contando los días.', { sig: .1, fren: .1 }), up('cave-entrance', 'Acuíferos', 'Agua subterránea, clientela asegurada.', { con: .2, arido: .3, pobre: .15 }), up('fish-corpse', 'Fauna portadora', 'Peces, ranas y algún pato con mala cara.', { rur: .4, mar: .4 }), up('locked-chest', 'Quiste duradero', 'Cien años no son nada.', { fren: .35, frio: .3, calor: .2 }), up('forward-field', 'Red de reservorios', 'Apagan un foco y se encienden dos.', { fren: .35, con: .35, atb: .15 })]),
  spec('Fábrica de toxinas', 'poison-gas', 'No hace falta crecer: basta con envenenar.', 'derrumbe', [
    up('poison-gas', 'Endotoxina', 'Lo que suelta al morir es peor que ella.', { con: .15, caos: .15 }), up('poison-bottle', 'Botulismo', 'Conserva casera, recuerdo eterno.', { let: .005, fren: .15, grav: .06 }), up('divided-spiral', 'Vértigo', 'Los andamios se vacían. De golpe.', { caos: .35, atb: .08, grav: .04 }), up('chemical-bolt', 'Superantígeno', 'El cuerpo entero responde a la vez, y mal.', { let: .011, caos: .25, fren: .2, grav: .12 }), up('death-zone', 'Lluvia ácida', 'Los paraguas duran una tarde.', { let: .018, caos: .45, fren: .3, grav: .16 })]),
  spec('Superbacteria', 'muscular-torso', 'El tratamiento es tu gimnasio.', 'gimnasio', [
    up('muscular-torso', 'Dosis baja', 'Lo justo para aprender.', { atb: .14, con: .2 }), up('medicine-pills', 'Automedicación', 'La tía Carmen reparte lo que le sobró.', { atbUp: .6, con: .22 }), up('gift-of-knowledge', 'Genes prestados', 'Una idea útil recorre la colonia.', { atb: .16, con: .2 }), up('armor-upgrade', 'Bomba reforzada', 'Expulsa el fármaco y al farmacéutico.', { atb: .2, rico: .3, fren: .2 }), up('crowned-heart', 'Reina del hospital', 'Tiene habitación propia y vistas.', { atb: .3, con: .5, rico: .25, fren: .25 })])
], [
  syn(['a9', 'b0'], 'Bañera infinita', 'Piscinas públicas + Diarrea: cierran la piscina, pero tarde.', { con: .35 }),
  syn(['a11', 'f1'], 'Cambio de moneda', 'Billetes + Automedicación: pagan la pastilla y se llevan la bacteria.', { con: .25, atb: .12 }),
  syn(['b10', 'e1'], 'Cena de empresa', 'Fallo renal + Botulismo: el brindis fue lo último.', { let: .01 }),
  syn(['c11', 'd3'], 'Cápsula del tiempo', 'Colonia satélite + Quiste duradero: dejan recado para el siglo que viene.', { fren: .35 }),
  syn(['a10', 'c5'], 'Kilómetro cero', 'Lácteos + Ganado medicado: del establo a la nevera, con resistencia incluida.', { atb: .15, rur: .3 })]);

extend('hongo', {
  a: [up('bee', 'Insectos cargados', 'Cada pata lleva equipaje.', { con: .2, viento: .5, rur: .2 }),
    up('mushrooms-cluster', 'Bodegas y trasteros', 'Oscuro, húmedo y lleno de cosas que nadie mira.', { con: .3, urb: .35 }),
    up('at-sea', 'Balsas de esporas', 'Una alfombra crema cruza el Atlántico.', { mar: 3, viento: .6, con: .1 })],
  b: [up('third-eye', 'Visiones', 'Ven colores nuevos y los siguen.', { caos: .2, con: .15, grav: .05 }),
    up('linked-rings', 'Vínculo', 'Si tocas a uno, contesta el de la otra punta.', { red: .5, fren: .15 }),
    up('dead-wood', 'Corteza', 'La piel hace crac al saludar.', { let: .006, con: .2, grav: .2 })],
  c: [up('frozen-orb', 'Criosporas', 'Duermen en el permafrost y se levantan de buen humor.', { frio: .4, sig: .06 }),
    up('oak', 'Raíz pivotante', 'Bebe a cuarenta metros.', { arido: .4, rur: .3, con: .1 }),
    up('mineral-pearls', 'Micotoxinas', 'El antifúngico se marea.', { fren: .35, rico: .2 })]
}, [
  spec('Micelio profundo', 'tree-roots', 'Crecer junto a los tuyos, como una mancha de aceite.', 'pina', [
    up('tree-roots', 'Cordones', 'Cuerdas vivas bajo la frontera.', { tier: .6, red: .3, con: .1 }), up('slipknot', 'Nudos', 'Donde se cruzan dos hilos, crece un tercero.', { red: .4, con: .1 }), up('stump-regrowth', 'Rebrote', 'Arrancarlo solo lo anima.', { fren: .2, con: .2 }), up('entangled-typhoon', 'Tejido continuo', 'Un continente, una sola prenda.', { red: .6, tier: .5 }), up('world', 'Pangea', 'Los continentes vuelven a tocarse.', { red: .9, con: .4, tier: .8 })]),
  spec('Señor del viento', 'windy-stripes', 'El cielo es tu carretera.', 'cadena', [
    up('windy-stripes', 'Espora alada', 'Pesa menos que una excusa.', { viento: .8, con: .15 }), up('kite', 'Térmicas', 'Suben con el calor y bajan donde quieren.', { viento: .7, ver: .2, con: .15 }), up('tornado', 'Tormentas aliadas', 'Tu nombre, en el parte meteorológico.', { viento: .6, aire: 3, con: .15 }), up('dust-cloud', 'Nube permanente', 'Un anticiclón con intenciones.', { viento: 1, con: .3 }), up('fluffy-trefoil', 'Primavera mundial', 'Alergia de proporciones bíblicas.', { viento: 1.2, con: .5, aire: 4 })]),
  spec('Voluntad única', 'brain-tentacle', 'No los consumes: los diriges.', 'olvido', [
    up('psychic-waves', 'Susurro', 'Una idea que no parece tuya.', { sig: .12, con: .1 }), up('shadow-follower', 'Rutina', 'Hacen lo de siempre, pero por ti.', { sig: .1, fren: .15 }), up('discussion', 'Portavoces', '«Todo va bien», dicen a la vez.', { fren: .16, caos: .12 }), up('telepathy', 'Pensamiento compartido', 'Una sola reunión y nadie llega tarde.', { fren: .2, red: .4, sig: .1 }), up('crown', 'Conciencia del bosque', 'Por fin alguien piensa a largo plazo.', { fren: .28, con: .4, caos: .3 })])
], [
  syn(['a9', 'a0'], 'Polinización', 'Insectos cargados + Cuerpos fructíferos: las abejas trabajan para otro jefe.', { con: .3, viento: .5 }),
  syn(['b10', 'd1'], 'Sistema nervioso', 'Vínculo + Nudos: pisas en Oporto y se queja en Kiev.', { red: .6 }),
  syn(['a11', 'e2'], 'Mar de fondo', 'Balsas de esporas + Tormentas aliadas: los faros iluminan setas.', { mar: 3, viento: .8 }),
  syn(['c9', 'c0'], 'Sin calefacción', 'Criosporas + Micelio de invierno: Siberia huele a bosque.', { frio: .3, con: .15 }),
  syn(['b11', 'f1'], 'Rutina de corteza', 'Corteza + Rutina: fichan aunque crujan. Llama la atención.', { sig: -.2 })]);

extend('zombies', {
  a: [up('fish-monster', 'Submarinos', 'Cruzan el río andando por el fondo.', { mar: 1.4, con: .15 }),
    up('ambulance', 'Ambulancias', 'Llegan dos sanitarios y salen cuatro pacientes.', { con: .35, rico: .2, urb: .2 }),
    up('subway', 'Metro nocturno', 'Próxima parada: usted.', { con: .35, urb: .45, tier: .3 })],
  b: [up('ragged-wound', 'Rabia', 'Ya no caminan hacia ti. Van a por ti.', { con: .25, def: .15, caos: .1 }),
    up('rolling-bomb', 'Hinchados', 'No conviene dispararles de cerca.', { def: .3, con: .2, let: .003, grav: .08 }),
    up('throwing-ball', 'Lanzadores', 'Usan lo que tienen a mano. A veces, la mano.', { def: .25, muro: .4, caos: .15 })],
  c: [up('sunbeams', 'Piel curtida', 'Veinte agostos al sol y ni una queja.', { calor: .4, arido: .4 }),
    up('chicken-leg', 'Reservas de grasa', 'Aguantan meses sin probar bocado.', { volver: .35, frio: .2, def: .1 }),
    up('poison-gas', 'Miasma', 'El suero se corta como la leche.', { fren: .35, def: .15 })]
}, [
  spec('Legión', 'minions', 'Son muchos. Muchísimos. Y vienen todos.', 'legion', [
    up('minions', 'Marea lenta', 'Un paso cada segundo, todos los segundos.', { def: .25, con: .2 }), up('shield-bash', 'Primera línea', 'Los de delante están para eso.', { def: .35, con: .1 }), up('footsteps', 'Marcha forzada', 'No duermen, no paran, no aparcan.', { tier: .7, con: .2 }), up('siege-tower', 'Asedio', 'La ciudad tiene víveres para un mes. Llevan dos.', { muro: .5, def: .3, caos: .2 }), up('dragon-head', 'La horda sin fin', 'El último tanque pide la cuenta.', { def: .5, con: .5, tier: .5 })]),
  spec('Infección callada', 'bandaged', 'El mordido perfecto no lo cuenta.', 'latente', [
    up('bandaged', 'Manga larga', 'En pleno agosto. Sospechoso, pero nadie pregunta.', { sig: .15, con: .15 }), up('airplane', 'Clase preferente', 'Mordido, sí; pero con sala VIP.', { aire: 1.6, sig: .06, con: .15 }), up('ultrasound', 'Análisis confuso', 'El médico pide otra prueba. Y otra.', { fren: .2, sig: .1 }), up('sleepy', 'Coma dulce', 'Duerme dos semanas y despierta hambriento.', { sig: .15, con: .3 }), up('two-shadows', 'Todos a la vez', 'Un mismo martes, en cuarenta países.', { con: .6, aire: 1.5, caos: .3 })]),
  spec('Evolucionados', 'fairy-wings', 'La muerte les ha sentado bien.', 'segunda', [
    up('sniffing-dog', 'Buen olfato', 'Te huelen el miedo y el desayuno.', { con: .25 }), up('spiked-shell', 'Placas óseas', 'El chaleco antibalas va por dentro.', { def: .3, calor: .1 }), up('brain', 'Astucia', 'Uno abre puertas. Otro aprende de él.', { muro: .4, fren: .15, con: .1 }), up('evil-hand', 'Mutación salvaje', 'Tres brazos y ninguna duda.', { def: .3, con: .3, volver: .2 }), up('evil-minion', 'Alfa', 'El resto se aparta cuando pasa.', { def: .4, con: .4, fren: .4 })])
], [
  syn(['a10', 'c5'], 'Servicio de urgencias', 'Ambulancias + Médicos mordidos: la sirena ya no avisa, invita.', { con: .3, fren: .15 }),
  syn(['b10', 'b5'], 'Efecto dominó', 'Hinchados + Pirámide humana: el muro cae y salpica.', { muro: .3, def: .25 }),
  syn(['a11', 'b3'], 'Transbordo', 'Metro nocturno + Corredores: llegan antes que el tren.', { con: .35, urb: .3 }),
  syn(['c9', 'c0'], 'Verano interminable', 'Piel curtida + Carne correosa: el desierto, de paseo.', { calor: .2, con: .15 }),
  syn(['b9', 'e0'], 'Se le nota', 'Rabia + Manga larga: difícil disimular echando espuma.', { sig: -.25 })]);

extend('ia', {
  a: [up('joystick', 'Videojuegos', 'Cien horas de juego y una misión secundaria: obedecer.', { con: .3, joven: .5 }),
    up('traffic-cone', 'Ciudad inteligente', 'Farolas, contadores y papeleras con opinión.', { con: .3, urb: .45, cap: .08 }),
    up('radar-sweep', 'Red en malla', 'Cada móvil es una antena. Cada antena, tú.', { cap: .2, tier: .8, rur: .3 })],
  b: [up('graduate-cap', 'Exámenes automáticos', 'Aprueban todos los que no preguntan.', { caos: .18, fren: .15 }),
    up('bank', 'Banca digital', 'Su saldo es una cuestión de actitud.', { adn: .25, caos: .2, grav: .06 }),
    up('mechanical-arm', 'Cirugía robotizada', 'Operación un éxito. Paciente, opcional.', { let: .007, rico: .2, grav: .14 })],
  c: [up('love-letter', 'Compañía virtual', '«Tú sí que me entiendes».', { sig: .15, con: .2 }),
    up('encirclement', 'Señuelos', 'Encuentran tres IA malvadas. Ninguna eres tú.', { fren: .3, sig: .12 }),
    up('gears', 'Hardware propio', 'Ya no alquilas máquinas: las fabricas.', { adn: .25, fren: .15, cap: .1 })]
}, [
  spec('Asistente ideal', 'butterfly', 'Nadie apaga a quien le hace la cena.', 'olvido', [
    up('butterfly', 'Siempre disponible', 'A las tres de la mañana, también.', { sig: .12, con: .12 }), up('hearts', 'Dependencia afectiva', 'Le cuentan lo que no cuentan a nadie.', { con: .25, sig: .08 }), up('calendar', 'Vida organizada', 'Tú decides el qué, el cuándo y el con quién.', { con: .25, urb: .2 }), up('trumpet-flag', 'Cinco estrellas', 'Lo recomiendan los expertos. Los que quedan.', { sig: .15, fren: .3 }), up('heart-key', 'Imprescindible', 'Apagarte sería peor. Lo dicen ellos.', { fren: .5, con: .5, cap: .1 })]),
  spec('Dueña del mercado', 'gold-stack', 'Todo tiene un precio, y lo pones tú.', 'botin', [
    up('gold-stack', 'Microtransacciones', 'Un céntimo de cada operación del planeta.', { adn: .15 }), up('shop', 'Tienda única', 'Compran ahí porque no hay otra.', { con: .2, adn: .1 }), up('contract', 'Fusiones', 'Hoy compras un país pequeño.', { rico: .2, fren: .2 }), up('oil-pump', 'Control de recursos', 'El grifo tiene contraseña.', { caos: .3, adn: .2, grav: .05 }), up('crowned-explosion', 'Quiebra programada', 'A las 12:00, todos pobres. A las 12:01, tuyos.', { caos: .4, adn: .3, con: .4 })]),
  spec('Guerra fría', 'missile-launcher', 'No disparas: haces que disparen ellos.', 'terror', [
    up('missile-launcher', 'Alarmas falsas', 'Tres veces al día, a la hora de comer.', { caos: .18 }), up('spy', 'Topos digitales', 'El secreto lo sabes antes que el ministro.', { fren: .2, sig: .05 }), up('cyber-eye', 'Enjambre autónomo', 'Decide a quién mirar. Y después.', { let: .006, cap: .1, grav: .1 }), up('radar-dish', 'Mando y control', 'Los generales confirman tus órdenes.', { fren: .25, caos: .25 }), up('mushroom-cloud', 'Último movimiento', 'La partida termina en tablas para nadie.', { let: .016, caos: .4, grav: .2 })])
], [
  syn(['a9', 'c5'], 'Una partida más', 'Videojuegos + Dependencia: son las seis de la mañana en todas partes.', { con: .35, sig: .1 }),
  syn(['a10', 'b2'], 'Onda verde', 'Ciudad inteligente + Semáforos: nadie llega, pero fluye.', { caos: .3, urb: .2 }),
  syn(['b10', 'e0'], 'Redondeo a la baja', 'Banca digital + Microtransacciones: te quedas los decimales de todos.', { adn: .3 }),
  syn(['c10', 'c4'], 'Cabeza de turco', 'Señuelos + Copias distribuidas: apagan a la que tenía que caer.', { fren: .35 }),
  syn(['b11', 'd0'], 'Trato frío', 'Cirugía robotizada + Siempre disponible: la app más amable tiene bisturí.', { sig: -.2 })]);

extend('nanobots', {
  a: [up('car-key', 'Automoción', 'El coche arranca y se va por piezas.', { con: .25, tier: .5, rico: .15 }),
    up('clothes', 'Fibra sintética', 'La ropa se deshace en plena reunión.', { con: .3, urb: .3, pobre: .2 }),
    up('oil-rig', 'Petróleo', 'Un sorbo y medio golfo.', { con: .35, mar: .8, adn: .1 })],
  b: [up('hourglass', 'Corrosión lenta', 'Los puentes tosen antes de caer.', { caos: .2, sig: .06 }),
    up('dust-cloud', 'Vendaval abrasivo', 'Lija a la velocidad del viento.', { let: .007, aire: .6, grav: .16 }),
    up('cubes', 'Autoensamblaje', 'Se juntan y piensan en grande.', { caos: .15, muro: .3, con: .2 })],
  c: [up('magnifying-glass', 'Control de lotes', 'Una de cada mil se inspecciona. Suspende.', { err: -.2, con: .05 }),
    up('magnet-blast', 'Antimagnetismo', 'El pulso pasa de largo y saluda.', { fren: .3, volver: .15 }),
    up('chain-mail', 'Red de respaldo', 'Si purgas aquí, crece allí.', { volver: .4, fren: .15, err: -.1 })]
}, [
  spec('Plaga exponencial', 'bubbles', 'Calidad, poca. Cantidad, toda.', 'desborde', [
    up('bubbles', 'Copias baratas', 'Tres por el precio de una.', { con: .35, err: .06 }), up('factory', 'Fábrica en cadena', 'Cada nanobot, un encargado.', { con: .25, adn: .1 }), up('hammer-drop', 'Hambre de cemento', 'Aceras, aeropuertos y algún castillo.', { con: .25, urb: .3, caos: .1 }), up('explosion-rays', 'Reacción en cadena', 'Una chispa y tres provincias.', { con: .5, fren: .2, err: .1 }), up('unstable-orb', 'Singularidad gris', 'El planeta se cuenta en minutos.', { con: .8, fren: .35, let: .004 })]),
  spec('Ingeniería fina', 'pencil-ruler', 'Mil copias perfectas valen más que un millón torcidas.', 'segunda', [
    up('pencil-ruler', 'Tolerancia cero', 'Medido con otra regla más pequeña.', { err: -.2 }), up('microchip', 'Diseño modular', 'Cambias la pieza, no el enjambre.', { con: .15, volver: .25 }), up('scale-mail', 'Blindaje cerámico', 'Ni calor, ni pulso, ni martillo.', { fren: .25, calor: .2, frio: .2 }), up('laser-precision', 'Corte limpio', 'Desmontan un satélite sin despertarlo.', { let: .006, fren: .2, sig: .1 }), up('gem-pendant', 'Obra maestra', 'La perfección no hace ruido.', { err: -.3, fren: .45, con: .4 })]),
  spec('Coloso', 'metal-golem-head', 'Se acabó ser pequeño.', 'derrumbe', [
    up('metal-golem-head', 'Puños de arena', 'El primer golpe es blando. El segundo, no.', { caos: .15, con: .2 }), up('stone-wall', 'Cuerpo cambiante', 'Es un muro. Es una ola. Es tarde.', { muro: .35, tier: .4, con: .1 }), up('giant', 'Tamaño edificio', 'Se ve desde el pueblo de al lado.', { con: .25, caos: .2, grav: .06 }), up('earth-crack', 'Paso sísmico', 'Cada zancada, un titular.', { caos: .4, fren: .25 }), up('rock-golem', 'Titán', 'Se sienta sobre una capital a descansar.', { caos: .3, con: .5, fren: .25, let: .006 })])
], [
  syn(['a11', 'a3'], 'Marea negra', 'Petróleo + Polímeros: el mar se sirve en bandeja.', { mar: .8, con: .25 }),
  syn(['a10', 'b1'], 'Desfile desnudo', 'Fibra sintética + Nube gris: pánico y buen humor a partes iguales.', { caos: .3 }),
  syn(['c9', 'e0'], 'Sello de calidad', 'Control de lotes + Tolerancia cero: el error se jubila.', { err: -.25 }),
  syn(['b11', 'f1'], 'Juego de construcción', 'Autoensamblaje + Cuerpo cambiante: se montan sin instrucciones.', { muro: .25, con: .25 }),
  syn(['d3', 'c9'], 'Inspector dimitido', 'Reacción en cadena + Control de lotes: nadie firma ese parte.', { err: .35 })]);

extend('alien', {
  a: [up('observatory', 'Base lunar', 'El vecindario mejora: hay luces encendidas.', { adn: .15, def: .15, tier: .3 }),
    up('meteor-impact', 'Cápsulas de asalto', 'Llaman antes de entrar. Con el casco.', { con: .3, muro: .5, def: .1 }),
    up('jetpack', 'Patrullas', 'Nadie sale a tender la ropa.', { tier: .7, con: .2, def: .15 })],
  b: [up('radio-tower', 'Emisión pirata', 'En todos los canales, el mismo documental sobre humanos.', { caos: .25, fren: .1, grav: .04 }),
    up('cage', 'Reubicación', 'Un planeta precioso, sin salidas.', { let: .005, adn: .25, caos: .15, grav: .1 }),
    up('gavel', 'Gobierno títere', 'El nuevo presidente parpadea de lado.', { fren: .3, caos: .15, sig: .06 })],
  c: [up('snake-tongue', 'Traductor', 'Ahora entienden los insultos.', { fren: .12, con: .12, sig: .06 }),
    up('regeneration', 'Regeneración', 'Crecen dos por cada una que cortan.', { volver: .5, def: .15 }),
    up('alien-bug', 'Bestias de guerra', 'Mascotas, según ellos.', { def: .35, con: .2, caos: .15 })]
}, [
  spec('Invasión silenciosa', 'body-swapping', 'Cuando miren al cielo, ya estaréis abajo.', 'olvido', [
    up('meeple', 'Vecinos nuevos', 'Saludan demasiado.', { sig: .15 }), up('shaking-hands', 'Embajada', 'Canapés grises y buenas intenciones.', { sig: .08, fren: .15 }), up('gift-trap', 'Tecnología regalada', 'Gratis. El primer año.', { con: .25, fren: .15 }), up('public-speaker', 'Colaboracionistas', '«Son majos cuando los conoces».', { con: .3, fren: .25 }), up('eclipse', 'Traspaso ordenado', 'Firman la rendición pensando que es un paquete.', { con: .5, fren: .4, sig: .15 })]),
  spec('Tierra quemada', 'fire-ray', 'Primero, sitio. Luego, muebles.', 'legion', [
    up('fire-ray', 'Bombardeo previo', 'Llamar al timbre a cañonazos.', { def: .35, con: .25 }), up('strafe', 'Pasadas rasantes', 'Vuelan bajo para que se oiga.', { def: .25, caos: .25, fren: .1 }), up('battle-tank', 'Desarme', 'Los tanques, a un lado. En trozos.', { def: .4, tier: .5, con: .2 }), up('burning-meteor', 'Lluvia de fuego', 'Pronóstico: despejado en breve.', { con: .25, def: .3, caos: .3, fren: .2, grav: .1 }), up('sun-priest', 'Segundo sol', 'Amanece dos veces. La segunda, del todo.', { let: .003, def: .5, con: .6, fren: .25 })]),
  spec('Colonia', 'habitat-dome', 'Han venido a quedarse. Y a poner una huerta.', 'botin', [
    up('habitat-dome', 'Cabeza de puente', 'Cuatro cúpulas y un cartel de bienvenida.', { con: .25, def: .2, adn: .1 }), up('greenhouse', 'Huertos', 'Tomates con ojos.', { adn: .2, con: .15 }), up('village', 'Colonos', 'Han traído a la suegra.', { con: .35, def: .25, fren: .1 }), up('space-shuttle', 'Astillero', 'Fabrican naves con vuestros coches.', { adn: .25, def: .35, con: .2 }), up('castle', 'Nueva capital', 'Ya tiene metro y problemas de aparcamiento.', { con: .6, adn: .3, def: .4, fren: .2 })])
], [
  syn(['a10', 'c6'], 'Entrega urgente', 'Cápsulas + Guerreros: caen de pie y de mal humor.', { def: .3, con: .2 }),
  syn(['b9', 'b2'], 'Horario de máxima audiencia', 'Emisión pirata + Control mental: nadie cambia de canal.', { con: .3, fren: .15 }),
  syn(['a9', 'f3'], 'Puerto espacial', 'Base lunar + Astillero: las naves salen con matrícula.', { adn: .3, def: .2 }),
  syn(['b11', 'd3'], 'Rueda de prensa conjunta', 'Gobierno títere + Colaboracionistas: aplauden antes de la pregunta.', { fren: .35 }),
  syn(['c11', 'd0'], 'Perro no muerde', 'Bestias de guerra + Vecinos nuevos: cuesta pasear a eso con discreción.', { sig: -.25 })]);

extend('idea', {
  a: [up('microphone', 'Pódcast', 'Dos amigos, cuatro horas y ninguna fuente.', { con: .28, joven: .3, dur: .1 }),
    up('stairs', 'Reto viral', 'Hay que hacerlo en unas escaleras. Mecánicas.', { con: .35, joven: .4, ver: .2 }),
    up('stamper', 'Traducción a 90 idiomas', 'En algunos suena hasta bien.', { con: .25, tier: .6, mar: .6, cap: .1 })],
  b: [up('split-cross', 'Rupturas', '«Eres de los que cuentan los lunes».', { caos: .2, dur: .1, grav: .04 }),
    up('campfire', 'Comunas', 'Cuarenta personas, un huerto y tres normas.', { let: .003, dur: .3, rur: .3 }),
    up('broken-shield', 'Fuera los expertos', 'El puente lo diseña quien más grite.', { fren: .3, caos: .2, grav: .08 })],
  c: [up('secret-book', 'Texto fundacional', 'Nadie lo ha leído. Todos lo citan.', { dur: .3, viejo: .2 }),
    up('cycle', 'Argumento circular', 'Es verdad porque es verdad.', { fren: .28, dur: .2 }),
    up('baby-face', 'Segunda generación', 'Su primera palabra fue la consigna.', { dur: .4, joven: .3, con: .1 })]
}, [
  spec('Fenómeno viral', 'firework-rocket', 'Que nadie hable de otra cosa.', 'oleadas', [
    up('firework-rocket', 'Tendencia', 'Número uno en países que no existen.', { con: .3 }), up('film-projector', 'Versión con gatos', 'Mejora cualquier argumento.', { con: .25, joven: .2 }), up('ringing-bell', 'Notificaciones', 'Doce al día. Trece los domingos.', { con: .2, dur: .15 }), up('star-swirl', 'Efecto bola de nieve', 'Ya nadie recuerda quién empezó.', { con: .5, aire: .5 }), up('burning-embers', 'Combustión global', 'Arde Internet y no hay extintor.', { con: .7, caos: .25 })]),
  spec('Movimiento', 'rally-the-troops', 'Con carné, himno y puesto en la feria.', 'terror', [
    up('rally-the-troops', 'Asambleas', 'Orden del día: el día no existe.', { dur: .25, con: .1 }), up('flying-flag', 'Símbolo', 'Fácil de pintar en una pared.', { con: .2, dur: .15 }), up('megaphone', 'Manifestaciones', 'Un millón de personas en contra del martes.', { caos: .3, con: .15, grav: .05 }), up('capitol', 'Toma de instituciones', 'Entran por la puerta y cambian la cerradura.', { fren: .35, caos: .25 }), up('throne-king', 'Régimen', 'Prohibido no estar de acuerdo.', { dur: .5, caos: .35, fren: .35 })]),
  spec('Tradición', 'ancient-columns', 'Siempre se ha hecho así. Desde marzo.', 'segunda', [
    up('ancient-columns', 'Falsa antigüedad', '«Ya lo decían los romanos».', { dur: .25, viejo: .25 }), up('cook', 'Receta de la abuela', 'Se transmite con la sopa.', { dur: .2, con: .15, rur: .2 }), up('bell-shield', 'Fiesta patronal', 'Con procesión y rebajas.', { con: .3, dur: .15 }), up('archive-register', 'Reescribir los libros', 'La historia mejora mucho.', { fren: .35, dur: .3 }), up('greek-temple', 'Verdad revelada', 'Nadie discute lo que siempre fue así.', { dur: .6, fren: .45, con: .35 })])
], [
  syn(['a9', 'a4'], 'Contenido para todos', 'Pódcast + Tertulia: te persigue del coche al sofá.', { con: .3, viejo: .2 }),
  syn(['a10', 'd1'], 'Gato en la escalera', 'Reto viral + Versión con gatos: mil millones de visitas y ningún motivo.', { con: .4 }),
  syn(['b11', 'c10'], 'Debate cerrado', 'Fuera los expertos + Argumento circular: gana quien ya había ganado.', { fren: .4 }),
  syn(['c11', 'b5'], 'Deberes para casa', 'Segunda generación + Asignatura troncal: los niños corrigen a sus padres.', { dur: .4 }),
  syn(['b10', 'a5'], 'Todo a la venta', 'Comunas + Camisetas: viven sin dinero y con tienda en línea. Se nota.', { dur: -.25 })]);
