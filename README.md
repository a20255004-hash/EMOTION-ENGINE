# EMOTION ENGINE · Studio

Estudio audiovisual generativo e interactivo que funciona en el navegador. Transforma ideas, música e historias en experiencias 3D renderizadas en tiempo real (Three.js), que se pueden explorar, modificar con controles o con lenguaje natural, sincronizar con audio, organizar en secuencias narrativas, guardar y exportar.

> No usa vídeos pregrabados: cada fotograma se genera en la GPU del usuario.

## Puesta en marcha

Requisitos: Node.js ≥ 20.12 y un navegador con WebGL 2 (Chrome, Edge, Firefox o Safari recientes).

```bash
npm install
npm run dev          # web en http://localhost:5173 + API de integraciones en :8787
```

Producción:

```bash
npm run build
npm start            # sirve dist/ y la API en http://localhost:8787
```

La API es opcional: si no está en ejecución, el editor funciona entero en modo local y lo indica en la interfaz.

## Qué incluye

| Módulo | Funciones |
|---|---|
| **Tao · 道** | La filosofía oriental como lente para las emociones: **verso del día** (Laozi, Zhuangzi, Confucio; original chino y traducción propia), **equilibrio yin-yang** que lleva el paisaje de la quietud al movimiento, **rueda de los Cinco Elementos** (木火土金水) con estación, emoción, virtud y su tono pentatónico (宮商角徵羽), el ciclo que equilibra cada emoción según el Huangdi Neijing, **oráculo del I Ching** con tres monedas, líneas mutables, hexagrama derivado y 64 reflexiones propias, y conceptos para contemplar (wu wei, ma, wabi-sabi…). En «Sentir», cada emoción muestra su **mirada oriental** y un paisaje que la equilibra, siempre como invitación. |
| **Experience Studio** | **22 escenarios** con identidad, sonido propio y **respuesta al toque**. Orientales: *Jardín zen* (círculos en la arena donde tocas), *Bosque de bambú* (ráfagas de viento), *Estanque de lotos* (ondas y carpas koi que acuden), *Montañas de tinta* (bandadas de grullas), *Linternas del lago* (sueltas tu linterna) y *Cerezos en flor* (ráfagas de pétalos). Naturaleza y espacio: *Tormenta en el mar* (faro, lluvia y un rayo donde tocas), *Volcán* (ríos de lava y erupción al tocar), *Cascada en la selva* (bruma, poza y arcoíris que se enciende), *Pradera de lavanda* (nube de mariposas), *Bosque nevado* (cabaña encendida y remolino de nieve) y *Gigante anillado* (anillos, lunas, asteroides y estrellas fugaces). Además: *Océano onírico*, *Universo abstracto*, *Paisaje atmosférico*, *Aurora boreal*, *Bosque bioluminiscente*, *Ciudad neón*, *Dunas del desierto*, *Abismo submarino*, *Caverna de cristal* y *Vórtice cuántico*, que laten al tocarlos. 31 parámetros en tiempo real, 10 paletas con nombre, 14 atmósferas, «Sorpréndeme», 4 modos de cámara + control manual, pausa, reinicio, captura, pantalla completa, deshacer/rehacer y calidad adaptativa. |
| **Sonido ambiente** | Cada escenario tiene un paisaje sonoro generativo sintetizado en tiempo real (olas y campanas, viento polar y coro, grillos y búho, synthwave a tempo, ballenas y sonar, campanas de cristal con eco…). Los escenarios orientales usan instrumentos sintetizados de inspiración tradicional en escalas pentatónicas: guzheng, koto y guqin pulsados, flautas shakuhachi y dizi, erhu, cuencos y campanas de templo, shishi-odoshi, ranas, ruiseñor japonés. Tocar la escena también suena. La tormenta, el volcán, la cascada, la pradera, el bosque nevado y el planeta tienen lluvia y truenos, rugido y estallidos, estruendo de agua con aves tropicales, abejas y alondras, chimenea y cascabeles, y un drone cósmico con púlsar. Se adapta a la velocidad y la turbulencia, sigue a la secuencia, se mezcla con tu música, mueve las vinculaciones y se graba. |
| **Editor por lenguaje natural** | Intérprete local por reglas (sin red) que convierte instrucciones en operaciones validadas y también ejecuta **órdenes de la app** («sorpréndeme», «pausa», «haz una captura», «pantalla completa», «activa el sonido», «pon música», «reproduce la historia», «abre sound lab», «guarda una versión»…), muestra los cambios exactos (antes → después), avisa de lo que no entiende y permite deshacer. Capa opcional de IA: el modelo solo puede devolver operaciones del mismo esquema, que se validan en el servidor y otra vez en el cliente. |
| **Sound Lab** | Importación de audio (MP3/WAV/OGG/FLAC/M4A/WebM), pista de demostración sintetizada en el navegador, micrófono, transporte, espectro y medidores en vivo, estimación de tempo, sensibilidad/suavizado/intensidad/ataque/liberación, vinculaciones banda → parámetro activables individual o globalmente. Adaptador opcional de generación musical en el servidor (límites, cupo, tiempos de espera, coste estimado). |
| **Story Worlds** | Escenas con nombre, descripción, duración, mundo, parámetros, audio y transición (corte, fundido, morph, destello). Añadir, duplicar, eliminar y reordenar (arrastrar o botones). Línea de tiempo con reproducción, búsqueda y bucle. Generación local desde una idea y plantillas; opción IA. Consistencia entre escenas por grupos. |
| **Export Studio** | Captura re-renderizada hasta 4× (PNG/JPEG/WebP, límite real de la GPU), grabación de la experiencia en tiempo real con audio (MP4 o WebM según el navegador; escena en vivo o secuencia completa; resolución, fps y bitrate), progreso y vista previa del archivo. Exportación del proyecto en JSON. El vídeo por IA aparece separado y marcado como no disponible. |
| **Biblioteca** | Crear, nombrar, abrir, duplicar, eliminar (con confirmación), importar JSON. Autoguardado con estado visible, copia de recuperación ante recargas/cierres, versiones manuales y automáticas con restauración. |

## Atajos de teclado

`1`–`9`, `0` primeros escenarios · clic o toque sobre la escena para interactuar · `S` sorpréndeme · `M` sonido ambiente · `Espacio` pausa · `R` reiniciar · `P` captura · `F` pantalla completa · `H` ayuda · `Ctrl/⌘ Z` deshacer.

## Configurar integraciones opcionales

Copia `.env.example` a `.env` (nunca se envía al navegador):

```ini
# IA para el editor y Story Worlds
AI_PROVIDER=anthropic            # o openai-compatible / none
ANTHROPIC_API_KEY=...
AI_MODEL=claude-opus-5-5
AI_EFFORT=low                    # baja latencia para edición interactiva

# Cualquier API compatible con OpenAI (OpenAI, OpenRouter, Ollama, LM Studio…)
# AI_PROVIDER=openai-compatible
# OPENAI_COMPAT_BASE_URL=http://localhost:11434/v1
# OPENAI_COMPAT_MODEL=llama3.1

# Música
MUSIC_PROVIDER=mock              # mock = sintetizador de PRUEBA (no es IA) · http = adaptador genérico
MUSIC_API_URL=https://…          # http: POST {prompt, duration_seconds} → audio/* o JSON {audio_url|audio_base64}
MUSIC_API_KEY=...
MUSIC_MAX_DURATION_SEC=30
MUSIC_DAILY_LIMIT=20
MUSIC_COST_PER_SEC_USD=0.002     # solo informativo, se muestra antes de generar
```

Con el proveedor Anthropic se usa el SDK oficial con salida estructurada (esquema zod), reintento en el servidor con modelo alternativo si el principal declina (`fallbacks: "default"`), y manejo tipado de errores (clave inválida, límite de tasa, tiempo de espera, conexión). Los fallos del proveedor de música no consumen cupo.

## Verificación

```bash
npm run typecheck      # TypeScript estricto (cliente, servidor y pruebas)
npm test               # 79 pruebas unitarias: operaciones, intérprete y órdenes, sorpresa, análisis de audio, modulación, secuencias, escenarios, almacenamiento, contrato IA, servidor, I Ching (secuencia del rey Wen, líneas mutables), Cinco Elementos, yin-yang
npm run test:e2e       # Playwright sobre la build de producción + API
npm run build && npm run check:secrets   # sin claves en el cliente ni en respuestas/errores/registros
```

Las pruebas end-to-end comprueban en un navegador real: que los 22 escenarios se renderizan con imágenes distintas; que tormenta, volcán, cascada, pradera, bosque nevado y planeta responden al toque y suenan; el panel Tao (elementos, equilibrio, oráculo), el deslizador yin-yang, la interacción al tocar (linternas, ondas) frente a arrastrar, la mirada oriental de «Sentir» y la orden «abre el tao»; que los tres mundos originales se renderizan con imágenes distintas y sin errores de consola; que los controles cambian los parámetros del motor y la imagen; pausa/reanudación/reinicio; cámara y pantalla completa; las cuatro instrucciones de ejemplo y el aviso de lo no reconocido; importación, reproducción y análisis de un WAV (graves y pulsos detectados); que una vinculación modula la escena sin alterar el valor guardado y que se desactiva; pista de demostración y generación con el proveedor de prueba; rechazo de archivos inválidos; guardado y recuperación tras recarga (incluida una recarga inmediata); biblioteca con confirmación de borrado; versiones; exportación/importación JSON; Story (plantilla, edición, reordenación, reproducción, generador local, consistencia); captura a 2× con resolución real; grabación con pista de audio; distinción captura/grabación/vídeo IA; móvil y tableta sin desbordamiento; funcionamiento sin servidor y sin WebGL.

## Límites conocidos

- **Rendimiento**: depende de la GPU. La calidad adaptativa reduce la resolución interna si los fps caen de forma sostenida. En entornos sin GPU (renderizado por software) funciona, pero lento.
- **Grabación**: es en tiempo real; si el equipo no sostiene los fps, el vídeo tampoco. Safari graba MP4; Chrome/Firefox WebM (Chrome reciente también MP4). Sin `MediaRecorder` se ofrece la captura de imagen.
- **Alta resolución offline (4K/8K sin pérdidas)**: requiere un render determinista fotograma a fotograma; alternativa actual: captura hasta el límite de la GPU y grabación 1080p.
- **Intérprete local**: vocabulario acotado (ver «¿Qué entiende?» en la interfaz). Para instrucciones abiertas, el modo IA.
- **Generación musical**: el repositorio incluye un proveedor de *prueba* y un adaptador HTTP genérico; no se ha verificado contra un proveedor comercial concreto porque requiere credenciales.
- **Vídeo por IA, cuentas, sincronización y experiencias compartibles**: fases posteriores (ver `docs/ARCHITECTURE.md`); la interfaz no ofrece botones para ellas.
- El proyecto JSON no incluye las pistas de audio (pueden tener derechos de uso); se reimportan en Sound Lab.

## Plan de desarrollo

1. **MVP (hecho)**: motor 3D, tres experiencias, controles reales, análisis de audio y vinculaciones, intérprete local, proyectos con autoguardado, captura.
2. **Fase 2 (hecho)**: secuencias narrativas, grabación audiovisual, versiones, adaptadores IA/música opcionales.
3. **Fase 3**: proveedor musical comercial verificado, vídeo por IA asíncrono, render determinista de alta resolución.
4. **Fase 4**: cuentas, almacenamiento remoto con sincronización (`ProjectRepository` remoto + `project.sync`) y reproductor web compartible.

Arquitectura detallada: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Benchmarking de plataformas (solo análisis): [`docs/BENCHMARK.md`](docs/BENCHMARK.md).
