# Omnicide

![Portada de Omnicide](iconos/portada.jpg)

Juego de estrategia para el móvil en el que la amenaza eres tú. Eliges un virus, una bacteria, un hongo, zombies, una IA, nanobots, una invasión alienígena o una idea contagiosa, y te extiendes por un mundo con países reales antes de que encuentren cómo pararte.

**Jugar: https://rgbarco99.github.io/omnicide/**

![Capturas: inicio, mapa con tus frentes, plan del consejo, mejoras, última resistencia y final](docs/capturas.jpg)

## Qué tiene

- 8 amenazas, cada una con su aspecto, sus reglas y 4 finales ilustrados.
- 51 mejoras por amenaza, con sinergias, tres especializaciones excluyentes y un segundo nivel para reforzarlas o aligerarlas.
- 96 sucesos que dependen de lo que hayas elegido y te avisan de si una decisión te conviene.
- **Rumbo**: eliges hacia qué país empujar, con los días que faltan y lo que ganas al llegar.
- **Consejo mundial**: anuncia sus medidas antes de votarlas y puedes tumbarlas, golpear a quien las promueve o prepararte.
- **Encargos**: objetivos cortos, uno a elegir entre tres, con premio.
- **Última resistencia**: tres bastiones que contraatacan. Si caen los tres, ganas.
- Países con población, riqueza, clima, sanidad y fronteras propias.
- 4 dificultades, reto diario, logros y partida guardada en el propio dispositivo.

En el iPhone: Compartir > Añadir a pantalla de inicio.

## Desarrollo

JavaScript, Canvas y CSS, sin dependencias en el navegador. `index.html` se genera a partir de `src/`; no se edita a mano.

```bash
npm install
npm run build   # src/ -> index.html
npm run sim     # partidas automáticas para medir el equilibrio
npm run fuzz    # prueba todas las opciones de todos los sucesos
npm run tactic  # prueba encargos, medidas, bastiones y premios
```

| Carpeta | Contenido |
|---|---|
| `src/motor.js` | Motor del juego, sin acceso a la pantalla |
| `src/tactica.js` | Rumbo, consejo, encargos y última resistencia |
| `src/amenazas.js`, `src/ampliacion.js` | Amenazas, mejoras y especializaciones |
| `src/eventos.js`, `src/sucesos.js`, `src/finales.js` | Dificultades, sucesos y finales |
| `src/ui.js`, `src/mapa.js`, `src/arte.js`, `src/sonido.js` | Interfaz, mapa, dibujos y sonido |
| `finales/` | Ilustraciones de los 32 finales y sus miniaturas |
| `tools/` | Compilación, simulador y comprobaciones |
| `raw/` | Datos de origen de los países |

## Créditos

- Población y PIB: Banco Mundial (CC BY 4.0).
- Desarrollo humano, camas de hospital y edad: Our World in Data (CC BY 4.0).
- Mapa y ciudades: Natural Earth (dominio público).
- Iconos: autores de [game-icons.net](https://game-icons.net) (CC BY 3.0).

El carácter de cada Gobierno, la fuerza de los ejércitos y las amenazas son inventados para el juego.
