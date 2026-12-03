# Registro de desarrollo — TIDELIGHT (Treball de Recerca)

Este documento describe cómo se hizo el juego con una IA. Separa lo que se comprobó de lo que no se comprobó. Los datos de tiempo salen del reloj del sistema (`Get-Date`) en los momentos indicados; no hay ninguna cifra estimada presentada como medida.

## 1. Ficha

| Campo | Valor |
|---|---|
| Herramienta | Claude Code (pestaña Code de la app de escritorio de Claude, Windows 11) |
| Modelo | Claude Opus 5.5 (`claude-opus-5-5`) |
| Fecha | 29-11-2026 |
| Inicio (primer comando) | 16:37:31 (hora local) |
| Inicio de la documentación | 17:10:08 |
| Generación del ZIP final | 17:12:04 |
| Tiempo iteración 1 | 34 min 33 s de reloj (16:37:31 → 17:12:04) |
| Tiempo iteración 2 | ≈ 17 min de reloj (17:23:08 → 17:39:02 al terminar código y pruebas, más el empaquetado) |
| Prompts del usuario | **8** a 30-11-2026 (secciones 8-13) (secciones 8-10). Hasta la iteración 2 eran **3**. (1) El encargo inicial. (2) «Haz que esté más currado…», que pedía un rediseño visual más serio. (3) «Usa también las skills que tienes disponibles», enviado durante la iteración 2. Ver sección 8 |
| Correcciones humanas | Ninguna persona modificó código, arte ni niveles. Hubo indicaciones de dirección del usuario y, en el prompt 7, **corrección de dos defectos** que él detectó jugando (ver sección 12) |
| Recursos externos | Ninguno. Ni imágenes, ni audio, ni fuentes, ni librerías, ni red |
| Tamaño (tras la iteración 2) | 9 archivos JS, 4 473 líneas (incluidas 546 de pruebas). Versión de un archivo: 276 KB |

Herramientas del entorno usadas para verificar: Google Chrome 158 en modo *headless* (pruebas y capturas), el navegador integrado de la app (Chromium 156) y Python 3.12 (servidor local y script de build).

## 2. Proceso

1. **Inspección:** la carpeta de trabajo estaba vacía. Se comprobó qué había instalado: Chrome, Edge y Python sí; Node.js no.
2. **Plan:** HTML5 Canvas + JavaScript sin dependencias, con scripts clásicos (no módulos ES) para que funcione con doble clic desde `file://`. Arte por código, audio sintetizado, y un script que incrusta todo en un único HTML.
3. **Implementación**, por este orden: utilidades y entrada → audio → arte → niveles → física, protagonista y enemigos → jefe → núcleo del juego (estados, menús, guardado, HUD) → pruebas y escenas de captura.
4. **Verificación automatizada:** batería de pruebas dentro de la página (`?test=1`) ejecutada en Chrome headless y en el navegador integrado.
5. **Revisión visual:** se generaron capturas reales con Chrome headless (`?shot=`). La IA las miró y corrigió los problemas que vio (sección 4).
6. **Comprobación en tiempo real** en el navegador integrado: teclas reales (Enter, Escape), eventos de teclado simulados sobre el bucle real y estado del audio.
7. **Empaquetado:** versión de un archivo, ZIP y documentación.

## 3. Decisiones principales

- **Sin motor ni librerías:** así el resultado se abre offline con doble clic y todo el código es original y revisable.
- **Paso fijo de 60 Hz** para la lógica, independiente de la tasa de refresco. Esto también permite que las pruebas simulen segundos de juego de forma determinista.
- **Arte vectorial dibujado en tiempo real:** los personajes son poses procedurales (piernas, brazo, remo, bufanda con retardo) y no hojas de *sprites*. Así se evitan fotogramas incoherentes, tal como pedía el encargo.
- **Estética de grabado y acuarela:** tramas de líneas recortadas a las formas, contornos de tinta temblorosos, manchas translúcidas en capas, textura de papel multiplicada y viñeta.
- **Mejoras que abren camino:** las tres agujas son necesarias para avanzar, en coherencia con la historia (reunir la brújula). El doble salto se necesita para el muro final de la zona 1 y la Ola viajera para la pared de coral de la zona 2.
- **Punto de reaparición** en el último faro activado o, si en esa zona aún no hay ninguno, en la orilla de llegada. Al morir se recarga la zona y reaparecen los enemigos.
- **Al vencer al jefe** se borra la partida guardada (la aventura ha terminado) y se guardan aparte el mejor tiempo y el número de partidas completadas.
- **Señales de los ataques del jefe:** un marcador en el suelo antes del golpe de pinza, el ojo que se vuelve blanco antes de la embestida, la boca de la campana que brilla antes de las burbujas, el balanceo y un anillo luminoso antes del tañido, y sombras que crecen antes de la lluvia de rocas.

## 4. Errores encontrados y cómo se resolvieron

Todos los detectó el propio proceso (pruebas o revisión de capturas). Ninguno lo señaló una persona.

| # | Error | Cómo se detectó | Solución |
|---|---|---|---|
| 1 | El combo de barrido no pasaba del primer golpe (1,1,1) si se pulsaba antes de que terminara la animación | Prueba automatizada | El combo encadena también mientras el barrido sigue activo |
| 2 | La música se quedaba en el tema de la introducción al empezar la zona 1 | Comprobación en el navegador real (`TL.Audio.mood`) | `setMode('zonecard')` también cambia la música |
| 3 | La bufanda se estiraba en una línea larga tras teletransportes o reapariciones | Revisión de capturas | Restricción de longitud entre segmentos |
| 4 | La barra de vida del jefe tapaba el suelo donde está la jugadora | Revisión de capturas | Barra movida arriba |
| 5 | En la cisterna aparecían cuadriláteros turquesa opacos. El estilo de relleno se «heredaba» de la decoración anterior | Revisión de capturas (dos iteraciones: el primer arreglo atacó la causa equivocada, unos rayos de luz) | Se asigna el color dentro del bucle. Los rayos se rehicieron más translúcidos |
| 6 | Los títulos de zona se leían mal sobre el cielo claro | Captura en el navegador integrado | Texto con sombra de tinta |
| 7 | La prueba del jefe fallaba a veces porque el ataque se elige al azar | Ejecución repetida (falló 1 vez de 3) | La prueba fuerza cada ataque y comprueba señal → acción → vuelta a reposo |
| 8 | Varios fallos de las propias pruebas: una sustituía la función que aplica el daño por contacto; otra no soltaba la plataforma móvil al recolocar al personaje; otra medía el impulso aéreo con tiempos que hacían aterrizar antes | Resultados de las pruebas | Se corrigieron las pruebas sin tocar el juego |
| 9 | Con `file://` + `--dump-dom`, Chrome headless no devolvía resultados en el primer intento. No se averiguó la causa | Ejecución | Se pasó a un servidor HTTP local. Después, la versión de un archivo **sí** funcionó con `file://` en headless (45/45) |
| 10 | El navegador integrado usaba versiones en caché de los scripts | Una función nueva «no existía» | Servidor local con `Cache-Control: no-store` |

## 5. Pruebas realizadas

### 5.1 Automatizadas (programa que simula pulsaciones; NO es una partida humana)

Archivo: `js/tests.js`. Resultados completos en `pruebas/`.

- **Chrome 158 headless con `index.html` por HTTP:** 45/45 correctas, 0 errores de JavaScript.
- **Chrome 158 headless con `TIDELIGHT_un_archivo.html` por `file://`:** 45/45 correctas, 0 errores de JavaScript.
- **Copia extraída del ZIP, `index.html` por `file://` (Chrome 158 headless):** 45/45 correctas, 0 errores. Confirma que el ZIP es autosuficiente.
- **Navegador integrado (Chromium 156):** 46/46 en una ejecución anterior a las últimas correcciones visuales. Incluye la prueba de audio offline, que en headless no llega a volcarse porque termina después de que Chrome capture la página.

Qué cubren: arranque y menú; carga de todos los scripts; integridad de niveles; nueva partida → introducción → zona; aceleración y frenado; salto variable (toque 30 px frente a mantenido 111 px); impulso en suelo y en el aire (una vez por salto); los cuatro ataques (combo, arriba, estocada con rebote, ola cargada); percebe invulnerable cuando está cerrado; daño con invulnerabilidad temporal; muerte de enemigos; IA de los 5 enemigos (cada uno pasa por su señal y su ataque); curación limitada; agua y erizos; faro (punto de control, cura y guardado); fragmento, ventana de mejora y doble salto; muerte y reaparición en el faro; transición de zona; plataforma móvil; losa que se hunde; pared de coral; guardar y continuar; pausa; silenciar; jefe (despertar, compuerta, las 3 fases, los 6 ataques, daño a la jugadora, derrota → final → victoria); nueva partida desde la victoria; borrar el progreso; dibujado de todas las pantallas con efectos normales y reducidos.

**Bot de alcanzabilidad:** una búsqueda en anchura que prueba macro-acciones (caminar, saltar con varias duraciones, impulso, doble salto) usando la misma física del juego. Confirmó que se puede llegar del inicio a cada aguja, de cada aguja a la salida y hasta la arena del jefe. También confirmó que **sin** doble salto no se supera el muro final de la zona 1, es decir, que la mejora es necesaria. Limitaciones: ignora enemigos y viento, y trata las plataformas móviles como fijas a lo largo de su recorrido.

**Audio:** se renderizaron 3 s de música y efectos en un `OfflineAudioContext`. Pico 0,381, RMS 0,088, 0 valores NaN. Además, en el navegador integrado el `AudioContext` quedó en estado `running` tras pulsar una tecla. Esto demuestra que se genera señal sin errores, **no** que suene bien.

### 5.2 Capturas

Las 21 imágenes de `capturas/` son renderizados reales del juego en Chrome 158 headless a 960×540. Las escenas las monta un script (`?shot=`): coloca a la jugadora, simula algunas pulsaciones y captura. **No son fotogramas de una partida humana.** La pantalla de victoria (`20_victory.png`) muestra estadísticas a cero porque la escena se monta sin haber jugado.

### 5.3 En tiempo real, en el navegador integrado

- Teclas reales Enter (nueva partida) y Escape (saltar la introducción): funcionan.
- Eventos de teclado sobre el bucle real (mantener D 1,5 s, saltar, atacar): la jugadora avanzó 628 px y no hubo errores.
- Rendimiento: ese panel limita `requestAnimationFrame` a ≈30 por segundo incluso con un bucle vacío, así que **no sirve para medir FPS reales**. El tiempo de CPU de JavaScript por fotograma fue de 0,47 ms de media (peor caso 2,7 ms). Una prueba más larga con bot y eventos reales no se pudo completar porque el panel estaba oculto y el navegador pausa el bucle.

### 5.4 No realizado / no verificado

- **Ninguna partida humana completa.** La duración real (objetivo: 10-20 min), la dificultad y la sensación de control **no están medidas**. Se recomienda que una persona juegue y anote el tiempo que muestran la pausa y la pantalla de victoria.
- FPS reales en Chrome o Edge normales: no medidos. Para comprobarlo, activa Opciones → «Mostrar FPS».
- Microsoft Edge: no probado, aunque usa el mismo motor que Chrome.
- Firefox y Safari: no probados.
- Mando: el código existe, pero no se probó con un mando físico.
- Calidad estética del audio: nadie lo ha escuchado.
- Equilibrio del jefe: no jugado por una persona.

## 6. Criterios de calidad (autoevaluación de la IA, pendiente de revisión humana)

| Requisito | Estado |
|---|---|
| 3 zonas conectadas con identidad propia | Hecho y comprobado (capturas y pruebas) |
| Aceleración, frenado, salto variable, impulso | Hecho y comprobado con pruebas. La sensación de control no está validada por una persona |
| ≥ 3 ataques diferenciados con efectos | Hecho: 4 ataques (barrido x3, arriba, estocada, ola) |
| Varios enemigos con comportamientos distintos | Hecho: 5 tipos, IA comprobada |
| 3 fragmentos con mejoras | Hecho y comprobado |
| 3 faros como puntos de control | Hecho y comprobado |
| Curación limitada, muerte, reaparición | Hecho y comprobado |
| Jefe con fases, ataques variados y señales | Hecho: 3 fases y 6 ataques, comprobado. Equilibrio no validado |
| Intro, transición, victoria, nueva partida | Hecho y comprobado |
| Menú, controles, pausa, silenciar, interfaz | Hecho y comprobado |
| Guardado local opcional + reiniciar progreso | Hecho y comprobado |
| Funciona sin red; ZIP + archivo único | Hecho. El archivo único se probó con `file://` |
| Duración de 10-20 min | **No verificado** |
| Audio original y silenciable | Hecho. Calidad no evaluada de oído |
| Efectos reducidos | Hecho; se dibuja sin errores |

El resultado es un prototipo de investigación. No es equivalente a un juego comercial: el arte es vectorial y sencillo, las animaciones son poses procedurales y el diseño de niveles no se ha ajustado con jugadores.

## 7. Anexo: prompt utilizado

Único prompt enviado por el usuario (resumen fiel; el texto completo está en la conversación original):

> Desarrollar desde cero un videojuego corto pero completo, «TIDELIGHT», para comparar IAs en un Treball de Recerca. Plataformas y combate 2D para navegador con varias zonas, enemigos, coleccionables, puntos de control y jefe final; obra original. Concepto: fantasía costera melancólica pero esperanzadora; una cartógrafa busca tres fragmentos de brújula para reactivar un faro; estética de grabado ilustrado y acuarela luminosa, evitando la fantasía gótica y cualquier parecido con ASHEN OATH. Requisitos: 3 zonas, movimiento fluido con salto variable y esquiva, ≥3 ataques, varios enemigos, 3 fragmentos con mejoras, 3 faros, curación limitada, muerte y reaparición, jefe con fases y señales, intro, transición, victoria, nueva partida, menú, controles, pausa, sonido silenciable, guardado local opcional con reinicio. Entrega: ZIP con `index.html`, versión de un solo archivo, instrucciones, capturas reales y registro del proceso. Verificar lo posible, distinguir pruebas automatizadas de partida humana y no inventar datos.

## 8. Iteración 2: rediseño visual («más serio, menos cartoon»)

**Prompt 2 del usuario (literal):** «haz que este mas currado, mejora el motor grafico, haz mejores diseños tanto de protagonista, enemigos, mapa, mejora todo en general para que sea mas serio y no tan cartoon».

**Prompt 3 del usuario (literal, enviado durante el trabajo):** «usa tambien las skills que tienes disponibles y veas necesarios».

La lógica de juego, los niveles, los controles y las pruebas no cambiaron. Solo se rehízo la capa visual.

### Cambios

- **Motor de render nuevo** (`js/render.js`):
  - Iluminación dinámica: un búfer de luz a media resolución con luz ambiente por zona. Lo multiplican las fuentes de luz: farol de la protagonista, faros, braseros, faroles, medusas, ojos de enemigos, proyectiles y el ojo del jefe.
  - Resplandor aproximado (*bloom*) a partir de las luces intensas.
  - Reflejos reales en el agua: se copia invertida la franja de pantalla que queda encima, con ondulación.
  - Niebla con paralaje, lluvia en dos capas inclinada por el viento y relámpagos con trueno en el acantilado.
  - Siluetas de primer plano y postproceso: gradación de color por zona, grano de película y viñeta.
- **Personajes articulados:** la protagonista se dibuja con un esqueleto 2D con cinemática inversa:
  - Piernas de dos segmentos con ciclo de paso ligado a la distancia recorrida, para que los pies no patinen.
  - Brazos con codo y bastón-remo con hoja de latón.
  - Faldón del abrigo y coleta movidos por muelles.
  - Proporciones más realistas (cabeza pequeña, abrigo largo) y sombreado con degradados en lugar de contornos negros gruesos.
- **Enemigos rediseñados:** cangrejo ahogado con patas articuladas, medusa translúcida con capas y filamentos, ave de bruma de alas desflecadas, racimo de percebes y centinela encapuchado de piedra con ancla.
- **Jefe rediseñado:** seis patas articuladas, campana de bronce con pátina, bandas e inscripciones, pinza de dos segmentos con mandíbulas dentadas y ojo-farol que ilumina la escena.
- **Escenarios:**
  - Textura de piedra generada con ruido fractal, sillares tallados, esquinas erosionadas, oclusión ambiental y algas, raíces o regueros según la zona.
  - Atrezo: columnas rotas, anclas, redes, estatuas, braseros, árboles muertos, piedras en memoria de marineros perdidos, faroles y cadenas.
  - Fondos con perspectiva atmosférica: acueducto en ruinas, esqueleto de ballena, pecio, columnata, estatua hundida y el faro de Velaluz, que se acerca a medida que se avanza.
- **Interfaz sobria:** paneles oscuros translúcidos con filete dorado, tipografía con interletraje, HUD en franjas degradadas y mapa de transición como carta náutica.

### Skills utilizadas (por petición del usuario)

- `unity:craft-game-floors`: es para Unity, así que solo se aplicaron sus criterios generales. Se leyeron `art-direction.md`, `game-feel.md`, `vfx.md` y `visual-scorecard.md`. Cambios que salieron de ahí:
  - La vida (conchas) y la barra del jefe se animan en vez de cambiar de golpe, y la barra deja un rastro de daño.
  - Al recoger rocío aparece un texto flotante.
  - Las partículas toman sus colores de la paleta en lugar de usar blanco puro.
  - Las partes de la skill específicas de Unity (URP, Cinemachine, mezclador, TextMeshPro) no se aplicaron. La skill indica que no cubre el apartado de «look» 2D.
- `superpowers:verification-before-completion`: antes de dar la iteración por terminada se ejecutaron de nuevo el build, las pruebas por las dos vías y todas las capturas.

### Errores encontrados en la iteración 2 (todos detectados revisando capturas)

| Error | Solución |
|---|---|
| Los postes de las plataformas llegaban hasta el suelo desde muy alto y parecían horcas | Postes solo si hay suelo a ≤ 4 casillas; si no, un tirante corto |
| Lluvia y siluetas de primer plano demasiado opacas; tapaban la acción | Menos opacidad y densidad; primer plano desplazado hacia abajo |
| El resplandor del faro blanqueaba la escena diurna | Bloom y niebla reducidos en la zona de día |
| El brazo del jefe parecía una grúa | Segmentos más gruesos, anillos de caparazón y articulaciones mayores |
| El mapa de la introducción tenía manchas verde chillón sobre fondo oscuro | Papel de carta náutica con tonos apagados |

### Autoevaluación con la tabla de `visual-scorecard`

Criterios 2D de la skill, puntuados por la IA sobre las capturas. **No es una valoración humana.**

- Disciplina de paleta: 4/5. Los colores salen de `Art.pal` por zona; partículas ajustadas a la paleta.
- Uniformidad de estilo: 4/5. El mismo sistema de sombreado y contorno fino en personajes, escenario e interfaz.
- Profundidad de iluminación: 4/5. Luces cálidas sobre ambiente frío en la cisterna y el ocaso; ambiente que se oscurece por fases en el jefe.
- Silueta: 3/5. La protagonista se reconoce, pero mide ≈48 px a 960×540: es pequeña.
- Intencionalidad de la interfaz: 4/5. HUD y menús con estilo propio y coherente.
- Visibilidad de la respuesta: 3/5. Arcos de golpe, chispas, conchas que laten, rastro de daño, texto flotante y pausa breve al impactar.

### Verificación de la iteración 2

- Pruebas automatizadas: **45/45** con `index.html` por HTTP y **45/45** con `TIDELIGHT_un_archivo.html` por `file://` (Chrome 158 headless), 0 errores de JavaScript.
- 21 capturas regeneradas en `capturas/`.
- Tiempo de CPU por fotograma en headless, solo orientativo: media de 1,3 a 2,9 ms según la zona. Subió respecto a la v1 por la iluminación y los reflejos. Los FPS reales siguen **sin medir** en un navegador normal; puedes activar Opciones → «Mostrar FPS».
- Sigue sin haber ninguna partida humana. La sensación visual «seria» es un juicio de la IA a partir de capturas fijas, no del juego en movimiento.

## 9. Prueba con piloto automático (30-11-2026, 17:59 → 18:02)

A petición del usuario («dale para jugar a ver»), la IA intentó jugar en el navegador integrado con un piloto automático heurístico: un script que lee el estado del juego y envía eventos de teclado.

- **Resultado:** llegó a la zona 2 en 1:39 de juego, con la Aguja del Norte, el primer faro encendido, 1 muerte y 2 enemigos eliminados.
- **Problemas:** al principio el bot se quedó parado porque el panel perdió el foco y el juego soltó las teclas. Para arreglarlo se forzó la tecla de avance escribiendo directamente en el estado de entrada (`TL.Input.keys`), así que desde ese momento la prueba **ya no usaba solo el flujo de eventos reales**.
- Se interrumpió porque el usuario comunicó que **ya había jugado él mismo** («ya terminé de jugar hace rato»).
- **Es una prueba automatizada, no una partida humana.** Los datos de la partida del usuario no se han recogido todavía.

## 10. Iteración 3: la protagonista y su arma

**Prompt 4 del usuario (literal):** «haz que el personaje corra menos goofy porque es com raro y mejora todo lo que veas que es como muy cartoon y meter mejor render mejores texturas etc que este currado sobre todo ahora centrate en el prota y su arma, haz que tanto el prota sea mas caracterisitco mas vida y el arma mas recordable y aurilla sabes».

Inicio 18:06:21, fin de código y pruebas 18:11:55 (reloj del sistema), más el empaquetado.

### Diagnóstico de la carrera «torpe»

- Las piernas daban unos 6 ciclos por segundo, como aspas, sin fase de apoyo y con el cuerpo casi recto.
- La hoja de animación (`capturas/22_runcycle.png`) mostró además que el abrigo tapaba casi toda la pierna y que las piernas eran cortas: corría «en cuclillas».

### Cambios

- **Ciclo de carrera nuevo:**
  - Cadencia real (≈2,5 ciclos/s a velocidad máxima).
  - Cada pie pasa un 42 % del ciclo apoyado y un 58 % en el aire, en arco y con el talón alto.
  - El cuerpo sube y baja dos veces por ciclo, se inclina hacia delante y se inclina además al acelerar.
  - El brazo libre bracea opuesto a las piernas y el arma se lleva baja y hacia atrás.
- **Proporciones:** cadera más alta, piernas más largas, abrigo hasta medio muslo y botas altas con vuelta. Escala visual ×1,22 (el hitbox no cambia).
- **Más vida y carácter:**
  - Parpadeo y respiración.
  - En reposo largo, levanta la vista hacia el horizonte.
  - Faldón y coleta de dos tramos movidos por muelles, y un farol de latón en el cinturón que se balancea con la inercia y da luz.
  - Capucha caída y tubo de mapas cruzado a la espalda, que dan una silueta reconocible.
- **El arma, «Aguja de Marea» (remo-arpón):**
  - Asta de madera oscura con anillas de latón y alambre en espiral.
  - Hoja de bronce con acanaladura, garfio trasero y un dije de concha colgando del regatón.
  - Anillo-brújula con una gema de vidrio marino.
- **Aura del arma:**
  - La gema emite luz real en el sistema de iluminación y desprende motas luminosas.
  - El brillo crece con cada aguja de la brújula reunida y chisporrotea al cargar la ola.
  - Los arcos fijos de los ataques se sustituyeron por una **estela real** que sigue la trayectoria de la hoja.
- **Render:**
  - El cuerpo se dibuja en un búfer aparte para añadir **luz de contorno** con el color de cada zona.
  - **Sombra de contacto** proyectada sobre el suelo, que se encoge con la altura del salto, y sombras bajo los enemigos.
  - Niebla de primer plano más suave para no lavar a los personajes, y efecto de la ola más translúcido.
- **Temblor de cámara:** ahora sale de un «trauma» que decae (amplitud al cuadrado) con senos superpuestos, en vez de un desplazamiento aleatorio en cada fotograma.

### Skills utilizadas en esta iteración

- `ccgs-tr`: indica cómo registrar las sesiones (horas reales, iteraciones, fallos). También señala dos divergencias que **no se han corregido**:
  - Este proyecto **no usa el framework Claude Code Game Studios**. Si las otras IAs de la comparativa sí lo usan, es una variable que hay que declarar.
  - La documentación del TR debería estar **en catalán**, y este registro está en castellano.
- `gamedev-library`: se clonaron los repositorios que indica (`awesome-gamedev-agent-skills` y `gstack-game`) y se leyó `disciplines/game-feel/SKILL.md`. De ahí sale el temblor por trauma con senos superpuestos y la regla de que los efectos vuelvan exactamente a su valor de reposo.

### Errores encontrados

| Error | Cómo se detectó | Solución |
|---|---|---|
| Todo el rig daba `NaN` y el dibujo fallaba («createLinearGradient: non-finite»). El muelle leía su velocidad sin inicializar en la misma expresión | Prueba automatizada (43/45) y depuración en el navegador | Se lee la velocidad en una variable antes de usarla |
| Piernas cortas y abrigo demasiado largo: carrera en cuclillas | Hoja de animación | Nuevas proporciones |
| El tubo de mapas parecía una mochila cuadrada | Hoja de animación | Tubo más fino y pegado a la espalda |
| Nerea pequeña y «lavada» por la niebla en la zona de día | Captura en juego | Escala ×1,22, menos niebla frontal, contorno más suave de día |

### Verificación

- Pruebas: **45/45** con `index.html` por HTTP y **45/45** con el archivo único por `file://` (Chrome 158 headless), 0 errores de JavaScript.
- 22 capturas regeneradas, incluida la hoja de animación.
- La fluidez de la carrera en movimiento **no se ha comprobado** más allá de fotogramas fijos. Hace falta que una persona lo juegue y diga si sigue pareciendo torpe.

## 11. Iteración 4: impulso, forma de llevar la lanza y repertorio de ataques

**Prompt 5 del usuario (literal):** «me mola mucho la verdad, diria que mejores un poquito la animacion de dash y como lleva la lanza esa, tambien los ataques, los haria mas unicos la forma de ataques que sea diferente o tengan patrones diferentes no siempre tan repetitivos, como pegar mientras hace voltereta, inverso tal sabes, pero que este currado no tan cutre, mientras sigamos con nerea».

Inicio 18:20:12, fin de código y pruebas 18:24:38 (reloj del sistema), más el empaquetado. Es la primera valoración positiva explícita del usuario sobre el resultado.

### Skills utilizadas

- `game-feel-balance`. Se aplicó así:
  - Los números de combate salen del código a `js/config.js`, con tiempos en segundos y daño, retroceso, cajas de golpe e impulsos por ataque.
  - La pulsación de ataque se recuerda en un búfer de 0,15 s.
  - La congelación al impactar ocurre una vez por golpe, no una por enemigo alcanzado.
  - Las acciones siguen la cadena anticipación → acción → impacto → recuperación: la estocada retrae la lanza antes de lanzarse.

### Repertorio nuevo (antes: un barrido repetido tres veces)

| Ataque | Cuándo sale | Qué hace |
|---|---|---|
| Tajo | 1.º golpe del combo | Corte diagonal descendente |
| Molinete | 2.º golpe | La lanza da una vuelta completa en la mano |
| Estocada | 3.º golpe | Retrae la lanza y luego la lanza con un paso largo (daño 2, retroceso fuerte) |
| Barrido de resaca | Atacar corriendo a toda velocidad | Se agacha y desliza con un corte bajo (daño 2) |
| Revés | Dirección contraria + atacar | Golpea detrás sin girarse antes y queda mirando hacia el golpe |
| Voltereta | Atacar en el aire (una por salto) | Mortal completo con la lanza extendida: golpea alrededor y da una pequeña elevación |
| Tajo aéreo | 2.º ataque en el mismo salto | Corte rápido |
| Estocada de ola | Atacar durante el impulso o justo después | Lanzamiento largo con un instante de invulnerabilidad (daño 2) |
| Corte ascendente, estocada descendente, Ola de marea | Sin cambios | Ahora a dos manos donde corresponde |

### Animación

- **Impulso** en tres fases (anticipación, estiramiento y recuperación), con la lanza a dos manos apuntando hacia delante.
  - Las copias que deja atrás son siluetas de agua translúcidas, no duplicados opacos.
  - Al arrancar hay salpicadura y anillo, y durante el impulso, rayas de velocidad.
- **Forma de llevar la lanza:**
  - Al correr va a dos manos y en diagonal (antes se arrastraba baja hacia atrás).
  - En el aire, en diagonal hacia arriba.
  - En reposo, apoyada en vertical.
- La voltereta rota todo el cuerpo alrededor de la cadera, y la luz y la estela del arma siguen esa rotación.

### Verificación

- Dos pruebas nuevas: «Repertorio» (voltereta, revés, estocada de ola y barrido: que salga cada tipo y que dañe en la zona correcta; el revés, detrás) y «Combo de tres golpes distintos».
- **47/47** con `index.html` por HTTP y **47/47** con el archivo único por `file://`, 0 errores de JavaScript.
- Hoja de animación actualizada (`capturas/22_runcycle.png`) con todos los ataques y sus estelas.
- **Sin verificar:** si los tiempos de cada ataque se sienten bien al jugar y si el repertorio cambia el equilibrio frente al jefe. El barrido y la estocada de ola hacen daño 2 y pueden hacerlo más fácil. Hace falta probarlo jugando.

## 12. Iteración 5: correcciones del usuario a la iteración 4

**Prompt 6 del usuario (literal):** «no me mola que el de correr se meta debajo del suelo, intenta hacer otro que sea asi pero la idea mola, y el de cuando saltas no me gusta mucho queda como rara la voltereta, cuando arregles esos, haz tambien cuando te curas, mejora la animacion como señalar con la lanza arriba unos segundos y luego clavarla en el suelo fuerte, haciendo asi la animacion todo fluido etc, de mientras eso ahora, a bueno el dash tampoco me convence mucho cuando es aereo y de por si tampoco, haz que tenga que hacer algo con la lanza».

Inicio 18:29:56, fin de código y pruebas 18:32:53 (reloj del sistema), más el empaquetado.

**Esta es una corrección humana:** el usuario detectó dos defectos de la iteración 4 que las pruebas automatizadas no podían ver.

- El ataque a la carrera atravesaba el suelo con la lanza y el cuerpo. La causa era que el ángulo del arma pasaba por la vertical hacia abajo.
- La voltereta aérea se veía rara.

### Cambios

| Antes | Ahora |
|---|---|
| «Barrido de resaca»: agacharse y barrer (la lanza atravesaba el suelo) | **Corte rasante**: desliza con la lanza a ras del agua, levantando espuma, y remata con un corte ascendente. El ángulo del arma está limitado para que la punta no baje del suelo y, además, se recorta el dibujo a ras de suelo |
| «Voltereta»: mortal completo rotando el cuerpo | **Pirueta**: giro sobre su propio eje (la anchura del cuerpo sigue el coseno del giro) con la lanza extendida y un disco de luz alrededor. Golpea a ambos lados |
| Curación: agacharse y beber un frasco | Alza la lanza al cielo mientras la luz converge en la gema (0,5 s), la clava con fuerza en el suelo (impacto, onda, temblor y aquí cura) y se incorpora con la lanza clavada (hasta 0,9 s). La hoja enterrada queda oculta. Fases en `TL.CFG.heal` |
| Impulso: carrera agachada, con la lanza delante | **La lanza tira de ella**: la proyecta hacia delante y el cuerpo se tiende en horizontal tras el arma (60-70° en suelo, más en el aire), con un remolino de agua en la punta, siluetas de agua y rayas de velocidad |

### Verificación

- **47/47** con `index.html` por HTTP y **47/47** con el archivo único por `file://`, 0 errores de JavaScript. Las pruebas de curación y del repertorio siguen pasando con las nuevas fases.
- Hoja de animación regenerada (`capturas/22_runcycle.png`) con el impulso, el corte rasante, la pirueta y las dos fases de la curación.
- **Sin verificar:** la fluidez en movimiento. Sigue haciendo falta que el usuario lo juegue y lo confirme.

## 13. Iteración 6: ataque a la carrera e impulso aéreo

**Prompt 7 del usuario (literal, llegó cortado):** «na no me gusta cuando corre queda muy raro haz como que meta estocada y se queda quieto y luego pueda seguir corriendo sabes, y el dash aereo haz que sea diferente al».

El final se interpretó como «diferente al del suelo». El usuario **lo confirmó** después («Sí, al del suelo»).

Inicio 18:45:13, fin de código y pruebas 18:47:04 (reloj del sistema), más el empaquetado. Es otra **corrección humana**: el corte rasante de la iteración 5 tampoco convenció al jugarlo.

### Cambios

| Antes | Ahora |
|---|---|
| Corte rasante (deslizarse atacando) | **Estocada de frenada**: al atacar corriendo, frena en seco (desaceleración de 5200 px/s², polvo de frenada), planta los pies, lanza una estocada (daño 2) y después puede volver a correr. Parámetros `root` y `rootDecel` en `js/config.js` |
| El impulso aéreo era igual que el de suelo | **Remada aérea**: una palada del remo-arpón de delante hacia atrás que la impulsa, con salpicadura de agua desde la hoja. El impulso de suelo se mantiene (la lanza tira de ella) |

### Verificación

- Dos pruebas nuevas:
  - «Estocada a la carrera»: velocidad antes 250, durante el ataque 0, después 250.
  - «Impulso aéreo distinto del de suelo»: comprueba que el estado de impulso aéreo se activa en el aire y no en el suelo.
- **49/49** con `index.html` por HTTP y **49/49** con el archivo único por `file://`, 0 errores de JavaScript.
- Hoja de animación regenerada con la estocada de frenada y la remada aérea.

## 14. Publicación en GitHub (02-12-2026)

**Prompt del usuario (literal):** «sube este proyecto a un repo nuevo de GitHub privado llamado tidelight».

- GitHub CLI no estaba instalado. Con el permiso del usuario se instaló con `winget` (paquete oficial `GitHub.cli` 2.106.0, hash verificado por winget).
- El usuario inició sesión él mismo en el navegador; la IA no manejó credenciales.
- Se creó el repositorio **privado** `Ale-cmd10/tidelight` (rama `main`) y se subió el proyecto completo: 40 archivos.
- Para no publicar el correo personal, los commits usan el correo *noreply* de GitHub del usuario.
- Comprobación: el commit remoto de `main` coincide con el local (`e064350`).
- A partir de aquí, cada cambio del proyecto puede quedar registrado como un commit, lo que sirve también de historial para el TR.

## 15. Iteración 7: optimización del rendimiento (03-12-2026)

**Prompt del usuario (literal):** «optimizalo en este portatil, va a 15 fps estables pero va muy mal, intenta mejorarlo y ponlo en el repo».

Inicio 08:34 (mensaje del usuario), fin de código y pruebas 08:40 (reloj del sistema). Trabajo hecho desde Claude en la web (no Claude Code), con el repo clonado desde GitHub. **No se ha podido probar en el portátil del usuario**: las medidas son de un Chrome sin tarjeta gráfica (dibujo por software), que se parece más a un portátil modesto que a un PC de sobremesa.

### Diagnóstico

Se midió cuánto tarda cada parte del dibujo forzando al navegador a terminar cada fotograma (`getImageData`), y quitando cada efecto por turnos para ver cuánto ahorra.

| Escena | Antes (ms/fotograma) | Sin reflejos | Sin iluminación |
|---|---|---|---|
| Zona 1 | 90 | 28 | 59 |
| Zona 2 | 94 | 33 | 73 |
| Jefe (fase 3) | 31 | 28 | 13 |

- **Culpable principal: los reflejos del agua.** Para cada charco se copiaban ~37 tiras de la pantalla leyendo del propio canvas que se estaba dibujando. Cada lectura obliga al navegador a terminar todo lo pendiente antes de seguir, unas 37 veces por fotograma.
- **Segundo culpable: el halo de luz (bloom)**, hecho con `filter: blur(8px)` a pantalla completa en cada fotograma.
- **Por qué no se detectó antes:** la prueba de rendimiento de las iteraciones anteriores medía el tiempo sin esperar a que el navegador terminara de dibujar, y daba cifras engañosas (≈1-2 ms por fotograma).

### Cambios

| Antes | Ahora |
|---|---|
| Reflejo: ~37 lecturas del canvas por charco | Una sola copia de la franja a un búfer; las tiras se leen del búfer |
| Bloom con `blur(8px)` a pantalla completa | El halo se reduce a 1/8 de resolución y se amplía con suavizado (aspecto parecido, coste mínimo) |
| Una sola calidad | Opción **Calidad gráfica**: automática / alta / media / baja (ver README). La automática baja de nivel sola si mide menos de 50 FPS |
| Grano de película siempre | Solo en calidad alta |
| Contador de FPS | Muestra también el nivel de calidad activo |

### Resultado (Chrome sin GPU, ms por fotograma, menos es mejor)

| Escena | Antes | Alta | Media | Baja |
|---|---|---|---|---|
| Zona 1 | 90 | 26 | 21 | 12 |
| Zona 2 | 94 | 21 | 19 | 14 |
| Zona 3 | 72 | 19 | 17 | 12 |
| Jefe (fase 3) | 31 | 25 | 21 | 17 |

En calidad alta, las capturas de antes y después son prácticamente idénticas (diferencia media de píxel < 0,2 sobre 255).

### Verificación

- Prueba nueva: «Calidad gráfica: alta, media y baja dibujan sin errores (coste real por fotograma)», que esta vez sí espera a que termine el dibujo.
- **51/51** con `index.html` y **51/51** con el archivo único (por `file://`, Chrome headless en Linux), 0 errores de JavaScript. Resultados en `pruebas/resultados_iter7_*.txt`.
- **Sin verificar:** los FPS reales en el portátil del usuario. Hay que activar *Mostrar FPS* y comprobarlo.
