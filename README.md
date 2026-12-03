# TIDELIGHT — La cartógrafa de la marea

Aventura corta de plataformas y combate 2D para navegador. Nerea, cartógrafa de mareas, recorre tres zonas de un archipiélago para reunir las tres agujas de una brújula y volver a encender el Faro de Velaluz.

La versión 2 tiene un estilo más sobrio: iluminación dinámica, reflejos en el agua, niebla, lluvia, personajes articulados con cinemática inversa y escenarios con texturas y atrezo. Todo el arte se dibuja con código (Canvas 2D) y todo el audio se sintetiza en tiempo real (WebAudio). No usa imágenes, sonidos, fuentes descargadas, librerías ni conexión a internet.

## Cómo ejecutarlo

- **Opción A:** abre `index.html` con Chrome o Edge (doble clic). Necesita la carpeta `js/` al lado.
- **Opción B:** abre `TIDELIGHT_un_archivo.html`. Es la misma versión, con todo dentro de un solo archivo; funciona sin conexión y se puede copiar suelto.

El sonido empieza al pulsar la primera tecla o al hacer clic (los navegadores bloquean el audio hasta que hay interacción).

## La protagonista

Nerea lleva la **Aguja de Marea**, un remo-arpón de madera oscura y latón con una gema de vidrio marino. La gema ilumina la escena y su aura crece con cada aguja de la brújula que reúnes. `capturas/22_runcycle.png` muestra su hoja de animación.

## Controles

| Acción | Teclado | Mando |
|---|---|---|
| Moverse | A / D o ← / → | Stick izq. / cruceta |
| Saltar (mantener = más alto) | ESPACIO o Z | A |
| Atacar (combo de 3 golpes) | J o X | X |
| Golpe hacia arriba | ↑ + J | |
| Estocada descendente (en el aire, rebota) | ↓ + J | |
| Ola de marea (ataque cargado) | mantener J y soltar | |
| Impulso / esquiva (intangible un instante) | K, C o SHIFT | B / RB |
| Curarse (frasco de rocío) | F o H | Y |
| Descansar en un faro ya encendido | ↑ | |
| Bajar de una plataforma de madera | ↓ + SALTO | |
| Pausa | ESC o P | Start |
| Silenciar / activar sonido | M | |

En los menús: ↑/↓ para elegir, ENTER para confirmar, ESC para volver. También funciona con el ratón.

Para curarse (F), Nerea alza la lanza al cielo y luego la clava en el suelo: la curación llega con el impacto. Si te golpean antes, se interrumpe.

## Repertorio de ataques

| Ataque | Cómo |
|---|---|
| Tajo → Molinete → Estocada | J tres veces (cada golpe es distinto) |
| Estocada de frenada | J mientras corres: frena en seco, lanza la estocada y sigues corriendo |
| Revés (golpe hacia atrás) | Dirección contraria + J |
| Pirueta | J en el aire (una por salto) |
| Estocada de ola | J durante el impulso o justo después |
| Remada aérea | Impulso en el aire (palada del remo-arpón); en el suelo, la lanza tira de ella |
| Corte ascendente / Estocada descendente | ↑ + J / ↓ + J en el aire |
| Ola de marea | Mantener J y soltar |

Los números de cada ataque (duración, daño, alcance) están en `js/config.js`.

## Contenido

- **3 zonas conectadas:** Bajamar de las Conchas (llanuras de marea al amanecer), Cisterna Sumergida (ruinas interiores con plataformas móviles y losas que se hunden) y Acantilado del Faro (ascenso al atardecer con ráfagas de viento).
- **5 tipos de enemigo:** cangrejo de sal (patrulla y embiste), medusa farol (flota y lanza pulsos), gaviota de bruma (cae en picado), percebe escupidor (dispara en arco y es invulnerable mientras está cerrado) y centinela de coral (lento y pesado, con un golpe que hay que esquivar).
- **3 agujas de brújula con mejoras:** doble salto, Ola viajera (la ola cargada recorre distancia y rompe paredes de coral) y +2 de vida máxima con +1 frasco.
- **3 faros:** son los puntos de control. Restauran la vida, rellenan los frascos y guardan la partida.
- **Jefe final:** La Campana Ahogada. Tiene 3 fases y 6 ataques, cada uno anunciado con una señal visual y sonora.
- **Pantallas:** introducción, rótulos de zona, mapa de transición, final, victoria con estadísticas, pausa, controles y opciones. En opciones se pueden desactivar la música y los efectos de sonido, elegir la calidad gráfica (automática, alta, media o baja), activar efectos visuales reducidos, desactivar el guardado automático, mostrar los FPS y poner pantalla completa.
- **Guardado local** (`localStorage`) opcional, con la opción «Borrar progreso guardado» en el menú inicial.

## Rendimiento y calidad gráfica

En **Opciones → Calidad gráfica** hay cuatro niveles:

- **Automática** (por defecto): empieza en alta y, si durante la partida mide menos de 50 FPS durante 2 segundos, baja a media y después a baja. Avisa con un mensaje en pantalla.
- **Alta:** todos los efectos.
- **Media:** sin grano de película; los reflejos del agua son más cortos y bastos y hay menos lluvia.
- **Baja:** sin reflejos, sin halo de luz (bloom), sin siluetas de primer plano y con la lluvia mínima. Se mantiene la iluminación dinámica.

Si un ordenador sigue yendo lento, activa también *Efectos visuales reducidos* y *Mostrar FPS* para ver la cifra real.

## Modos de verificación (para el Treball de Recerca)

- `index.html?test=1`: ejecuta la batería de pruebas automatizadas y muestra los resultados en pantalla. Guarda y restaura tu partida.
- `index.html?shot=NOMBRE`: monta una escena concreta para hacer capturas (`title`, `zone1`, `boss1`…; la lista está en `js/tests.js`).
- `python tools/build.py`: regenera `TIDELIGHT_un_archivo.html` a partir de `index.html` y `js/`.

## Estructura

```
index.html                  página del juego
TIDELIGHT_un_archivo.html   versión de un solo archivo
js/util.js                  utilidades y entrada (teclado, ratón, mando)
js/audio.js                 música generativa, ambiente y efectos (WebAudio)
js/art.js                   dibujo: fondos, terreno, atrezo, personajes, interfaz
js/render.js                iluminación, reflejos, niebla, lluvia y postproceso
js/config.js                números de combate y feel (editables)
js/levels.js                las tres zonas
js/entities.js              física, protagonista, enemigos, proyectiles, partículas
js/boss.js                  jefe final
js/game.js                  estados, cámara, menús, guardado, HUD
js/tests.js                 pruebas automatizadas y escenas de captura
capturas/                   capturas reales generadas con Chrome
pruebas/                    resultados de las pruebas automatizadas
REGISTRO_TR.md              registro del proceso para el Treball de Recerca
```
