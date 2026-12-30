# Benchmarking competitivo — EMOTION ENGINE

> Documento de análisis. **No implica implementación**: es una base para decidir qué construir después.
> Fecha de elaboración: 30 de diciembre de 2026.
>
> **Estado tras la versión «Tao»** (publicada junto con este informe): EMOTION ENGINE ya tiene 16 escenarios (6 de inspiración oriental, interactivos al tocar) y una capa de filosofía oriental que pidió la persona responsable del producto: rueda de los Cinco Elementos con tonos pentatónicos, equilibrio yin-yang, oráculo del I Ching con tres monedas y líneas mutables (textos propios) y verso del día del Tao Te Ching (traducciones propias). Eso cubre en parte las recomendaciones 4, 5, 6 y 11; el resto sigue siendo solo análisis.

---

## 1. Resumen ejecutivo

- **Nadie une las tres capas que EMOTION ENGINE ya tiene juntas**: paisaje 3D generativo en tiempo real + sonido sintetizado en vivo + práctica emocional (nombrar, respirar, escribir), todo en el navegador, sin cuenta y con datos locales. Los líderes cubren una o dos: Endel genera sonido pero no paisajes; Portal ofrece imagen filmada en 12K y audio espacial, pero grabado; How We Feel tiene el mejor vocabulario emocional, pero sin dimensión sensorial; TRIPP pone mundos inmersivos en XR, pero con suscripción, IA en la nube y casco.
- **El vocabulario emocional granular es la principal brecha frente al mejor del sector.** How We Feel (Yale) usa un *mood meter* de energía × agrado, más de 140 palabras con definición, palabras propias, mapa corporal y estrategias por emoción. "Sentir" usa 9 categorías. Pasar de categorías a una cuadrícula energía/agrado con matices sería un salto de valor con un esfuerzo moderado.
- **Lo "adaptativo" es lo que hoy se percibe como premium en sonido.** Endel cambia el sonido según la hora (fases de 20 min), el clima, el movimiento, la luz y el pulso. Portal hace lo mismo con la luz del día (*Circadian Flow*). EMOTION ENGINE puede lograr algo parecido sin sensores ni servidor: con el reloj local, la emoción elegida o el ritmo de la respiración.
- **Respetar el "no" vende**: Insight Timer presume de "Free. No Ads. No AI."; Medito y Plum Village son gratuitas, sin cuenta y sin anuncios; How We Feel deja la IA apagada por defecto. La postura local-first y sin IA de EMOTION ENGINE es un diferenciador que hay que **comunicar**, no un hueco.
- **La filosofía oriental de calidad es sobria, textual y ritual, no decorativa.** Koda (Tao Te Ching) da un capítulo al día, el chino original al lado, una sentada de 8 minutos y una pintura de tinta que crece con la práctica. Los mejores I Ching (App of Changes, I Ching Oracle) cuidan el método de lanzamiento (milenrama o monedas), las líneas mutantes, el diario y la tipografía. **Ningún producto analizado une los cinco elementos (Wu Xing), las emociones, el paisaje y el sonido**: es un espacio libre.
- **Hay un riesgo de licencias a vigilar**: la traducción Wilhelm/Baynes del I Ching está bajo copyright (Princeton University Press, renovado en 1977) y solo aparece en apps que la licencian. Las de dominio público son Legge (1882/1891), Carus (1913) y Giles; otra opción es una traducción propia al español.
- **Referentes de diseño emocional**: Gris (el color vuelve al mundo etapa a etapa) y Journey (comunicación solo con sonidos musicales, sin texto) demuestran que **la emoción se diseña con color, música y ritmo, no con texto**. Es la gramática natural de un motor de paisajes.
- **El salto premium siguiente no es añadir funciones, sino crear rituales**: una apertura (cerrar los ojos, campana), un cierre (una palabra, como en Koda), la continuidad (paisaje que "recuerda" tu práctica) y transiciones lentas.

---

## 2. Metodología y fuentes

- **Fecha**: investigación realizada el 30/12/2026, con información de 2025 y 2026 cuando estaba disponible.
- **Cómo se verificó**: se priorizaron fuentes oficiales (webs de producto, centros de ayuda, fichas de App Store y Google Play, notas de prensa) y, después, reseñas o comparativas con fecha (The Guardian, Wirecutter, comparadores especializados). Los precios están en USD/EUR de las tiendas o webs de EE. UU./UE en la fecha citada por la fuente, y **pueden variar por región y promoción**.
- **Herramientas**: búsqueda web (Parallel Search) con lectura de extractos de cada fuente. No se instalaron ni probaron las apps; las descripciones se basan en documentación pública.
- **Qué no se verificó** se marca como *(no verificado)* en las fichas y con **?** en la matriz. No se inventaron cifras: cuando una fuente secundaria es la única que da un dato, se indica.
- **Sobre EMOTION ENGINE**: las capacidades se tomaron del briefing interno y se contrastaron con el repositorio. No hay *service worker* ni PWA, así que el modo offline es parcial; hay soporte de `prefers-reduced-motion` y atributos ARIA en varios componentes.

---

## 3. Fichas por categoría

### 3.1 Emociones, ánimo y bienestar mental

**How We Feel** (The How We Feel Project, ONG; concebida con el Yale Center for Emotional Intelligence, Dr. Marc Brackett)
- **Qué es**: un diario emocional gratuito que ayuda a ponerle nombre a lo que sientes, ver patrones y practicar estrategias de regulación.
- **Funciones destacadas**: *mood meter* con 4 cuadrantes (energía alta/baja × agradable/desagradable) y más de 140 palabras, cada una con color, forma y definición; palabras propias (mayo de 2026); mapa corporal de sensaciones; etiquetas de contexto (personas, lugar, actividad); sueño, ejercicio y clima, con datos de Apple Health; notas, fotos y voz; amigos con los que compartir check-ins; reflexión con IA **opcional y apagada por defecto**; interfaz en español (mayo de 2026).
- **Emoción / interacción / sonido / visual**: lo emocional es el centro. La interacción consiste en tocar colores y luego una nube de palabras. Tiene videos cortos de estrategias (respirar, reencuadrar, mover el cuerpo). No tiene una capa sonora ni visual inmersiva.
- **Modelo**: 100 % gratis, sin anuncios ni compras; vive de donaciones.
- **Plataforma**: iOS y Android; no tiene versión web, iPad ni reloj (según reseña de ProdApps, 2026).
- **Qué la hace premium**: base científica, color como lenguaje emocional, definiciones claras y privacidad (sin cuenta, datos en el dispositivo, investigación solo con *opt-in*).

**Daylio**
- **Qué es**: un micro-diario de ánimo "sin escribir una palabra", con entradas en dos toques (ánimo + actividades).
- **Funciones destacadas**: estadísticas y correlaciones entre ánimo y actividad; *Year in Pixels* (cada día del año es un cuadrado de color); metas; notas, fotos y audio; bloqueo con PIN o huella; copia de seguridad en Google Drive o iCloud; exportación a PDF o CSV.
- **Emoción / interacción / sonido / visual**: escala de ánimo con emojis personalizables. Es visual en forma de gráficos, sin capa sensorial.
- **Modelo**: freemium; versión gratuita sin límite de tiempo y Premium (App Store: de 4,99 a 35,99 USD; vitalicio 59,99 USD).
- **Plataforma**: iOS, Android y Apple Watch.
- **Qué la hace premium**: fricción mínima y la visualización anual en píxeles, que resulta muy compartible.

**Finch** (Finch Care PBC)
- **Qué es**: una mascota de autocuidado (un pájaro) que crece y sale de aventuras cuando cumples pequeñas metas.
- **Funciones destacadas**: metas diminutas ("bebe agua", "sal fuera"); check-in de ánimo por la mañana y reflexión por la noche; respiración; paisajes sonoros; temporizador de enfoque; *good vibes* entre amigos; eventos de temporada.
- **Emoción / interacción / sonido / visual**: un vínculo afectivo con un personaje; ilustración tierna; ritual de mañana y noche.
- **Modelo**: núcleo gratis; Finch Plus por 9,99 USD/mes, 69,99 USD/año o 119,99 USD/año el plan familiar (personalización, más *prompts*, recompensas).
- **Plataforma**: iPhone, iPad y Android.
- **Qué la hace premium**: gamificación amable, donde el cuidado del pájaro es la metáfora del cuidado propio, y un tono cálido sin culpa.

**Stoic** (Stoic app inc.)
- **Qué es**: un diario de reflexión diaria inspirado en el estoicismo y la filosofía práctica.
- **Funciones destacadas**: preparación matutina y reflexión nocturna; tema semanal con *prompts* escritos por personas; diarios guiados; meditación y respiración; cita diaria; rachas e insignias; registro de ánimo y hábitos. El plan Premium AI añade **mentores de IA** con distintas personalidades, análisis de entradas pasadas y recordatorios inteligentes.
- **Emoción / interacción / sonido / visual**: lo emocional queda en el check-in; el valor está en la filosofía aplicada y el ritual de dos momentos del día.
- **Modelo**: freemium; Premium de 6,99 a 39,99 USD, Premium + IA de 12,99 a 99,99 USD y vitalicio de 299 USD (App Store, dic. 2026). Una reseña indica que la IA envía entradas a OpenAI *(fuente secundaria)*.
- **Plataforma**: iOS, Android, Mac y web; integración con Apple Health.
- **Qué la hace premium**: Editors' Choice de Apple, ritual claro de mañana y noche, curaduría humana de las preguntas.

**Reflectly** (Kodeon)
- **Qué es**: un diario guiado "con IA", con preguntas diarias y gráficas de ánimo.
- **Funciones destacadas**: entradas de mañana y noche, citas, widget y resúmenes semanales y mensuales. Premium añade historias ilimitadas y estadísticas avanzadas.
- **Modelo**: freemium con anuncios; Premium de 4,99 a 59,99 USD. Reseñas de 2026 señalan poca evolución desde 2022 *(fuente secundaria)*.
- **Plataforma**: iOS y Android.
- **Qué la hace premium**: fue pionera en diarios con interfaz colorida y amable. Hoy es la referencia de lo que pasa cuando un producto deja de evolucionar.

**Bearable**
- **Qué es**: un rastreador de síntomas, ánimo y factores que busca correlaciones (incluso con retardo de hasta 7 días).
- **Funciones destacadas**: emociones personalizadas ilimitadas, energía, sueño, medicación, ciclo, clima, informes y exportación CSV. Premium desbloquea correlaciones, experimentos e historial completo.
- **Modelo**: gratis con historial de 30 días; Premium por 34,99 USD/año o 6,99 USD/mes.
- **Plataforma**: iOS y Android; sincronización con Apple Health y Google Fit.
- **Qué la hace premium**: rigor y transparencia. Los datos se cifran en el dispositivo antes de la copia en la nube y la empresa declara no venderlos.

**Calm**
- **Qué es**: una plataforma de meditación y sueño de gran escala.
- **Funciones destacadas**: más de 500 *Sleep Stories* con voces famosas; meditaciones diarias (Daily Calm, Daily Move); música y paisajes sonoros; en sept. de 2025 lanzó **Calm Sleep**, una app aparte con planes diarios y una barra de "preparación para el sueño" que sube con las tareas del día, integrada con HealthKit. Su blog trata qigong y tai chi; los instructores se inspiran en Zen, mantra y vipassana *(fuente secundaria, Mashable)*.
- **Emoción / interacción / sonido / visual**: producción audiovisual de altísima calidad. El sonido es grabado y compuesto, no generativo.
- **Modelo**: suscripción, 16,99 USD/mes o 79,99 USD/año (The Guardian, nov. 2025); planes familiar y vitalicio.
- **Plataforma**: iOS, Android, web y Apple Watch.
- **Qué la hace premium**: narradores famosos, la escena de lago como identidad, voz de marca serena y catálogo enorme.

**Headspace**
- **Qué es**: meditación estructurada en cursos, con acompañante de IA y acceso a coaching o terapia.
- **Funciones destacadas**: **Ebb**, un acompañante de IA empático que recomienda contenidos; cursos de 10 y 30 días con técnicas de tradición budista birmana y tibetana (vipassana y samatha) en lenguaje secular; Apple Watch con pequeños toques de respiración e interfaz *tap-to-calm*. Desde mayo de 2026 usa la HRV de Apple Health para proponer pausas en momentos receptivos.
- **Emoción / interacción / sonido / visual**: animación ilustrada propia muy reconocible; soporte conversacional para las emociones.
- **Modelo**: 12,99 USD/mes o 69,99 USD/año; planes de estudiante y familiar.
- **Plataforma**: iOS, Android, web y Apple Watch.
- **Qué la hace premium**: sistema de ilustración y movimiento coherente, cursos que enseñan técnica y el reloj como canal "invisible".

**Balance** (The Mind Company)
- **Qué es**: meditación que se **ensambla cada día** a partir de tus respuestas.
- **Funciones destacadas**: preguntas diarias sobre metas, experiencia y obstáculos; la app compone la sesión con una biblioteca de miles de archivos de audio, y se ajusta más cuanto más compartes. Tiene planes Foundations y Advanced gratuitos.
- **Modelo**: 69,99 USD/año u 11,99 USD/mes. En el pasado ofreció "primer año gratis", pero no figuraba en la ficha de EE. UU. en dic. de 2026.
- **Plataforma**: iOS y Android.
- **Qué la hace premium**: personalización sin chatbot, generativa a partir de piezas grabadas.

**Insight Timer**
- **Qué es**: la mayor biblioteca gratuita de meditación.
- **Funciones destacadas**: más de 300 000 prácticas gratuitas; clases en vivo; grupos; temporizador con campanas configurables que funciona offline; cursos. Lema: "Free. No Ads. No AI."
- **Modelo**: gratis; MemberPlus por 59,99 USD/año (cursos completos y descargas).
- **Plataforma**: iOS, Android, Mac, web, Apple Watch y LG TV.
- **Qué la hace premium**: la comunidad global en tiempo real y el temporizador con campanas, un ritual sencillo y bello.

**Waking Up** (Sam Harris)
- **Qué es**: meditación secular orientada a la comprensión de la mente.
- **Funciones destacadas**: curso introductorio de 28 días; lecciones de teoría; meditación diaria nueva; temporizador sin guía con sonido de fondo; listas propias; archivo de charlas (Alan Watts, Joseph Goldstein).
- **Modelo**: 129,99 USD/año en la web; **beca gratuita a petición**, sin preguntas.
- **Plataforma**: iOS, Android y web.
- **Qué la hace premium**: profundidad intelectual, voz consistente y gesto ético (la beca).

**Plum Village** (comunidad de Thich Nhat Hanh)
- **Qué es**: "un monasterio en tu bolsillo".
- **Funciones destacadas**: más de 100 meditaciones guiadas; **campana de mindfulness** que suena a lo largo del día para volver a la respiración; más de 300 videos de charlas y preguntas; meditaciones para niños; descargas offline.
- **Modelo**: gratis para siempre, sin anuncios ni compras; ONG financiada por la comunidad.
- **Plataforma**: iOS, iPad, Mac y Android.
- **Qué la hace premium**: autenticidad de linaje y sencillez radical: "suena una campana, respiras".

**Oak**
- **Qué es**: respiración y meditación minimalistas.
- **Funciones destacadas**: guiadas de 5 a 30 min (mindfulness y bondad amorosa); sentadas sin guía de 5 min a 24 h con campanas, cuencos o arroyo; *box breathing*; curso de mantra de 10 días; seguimiento del progreso.
- **Modelo**: gratis, sin plan de pago en la App Store.
- **Plataforma**: solo Apple (iPhone, iPad, Mac).
- **Qué la hace premium**: diseño limpio y copy breve ("Breathe in. Let go.").

**Medito** (Medito Foundation)
- **Qué es**: una app de meditación 100 % gratuita, de una ONG, con **código abierto** (Flutter).
- **Funciones destacadas**: cursos, retos de 30 días, historias para dormir, respiración, temporizador con ambiente y sesión diaria; sin cuenta ("medita en menos de 30 segundos").
- **Plataforma**: iOS y Android.
- **Qué la hace premium**: su coherencia ética y la eliminación total de fricción.

**Apple Health: State of Mind** (referencia de plataforma)
- **Qué es**: registro de emoción del momento o ánimo del día con un deslizador de *valencia* (muy desagradable ↔ muy agradable), etiquetas emocionales y "qué influye" (trabajo, familia…). Diseñado con expertos en ciencia emocional.
- **Funciones destacadas**: formas multidimensionales que cambian al deslizar; correlación con sueño, ejercicio y luz diurna. En Vision Pro, Mindfulness ofrece *Follow Your Breathing*, con animación y sonido que siguen tu respiración.
- **Qué la hace premium**: la emoción se expresa como **forma y color en movimiento**, no como formulario.

### 3.2 Paisajes sonoros generativos y adaptativos

**Endel**
- **Qué es**: paisajes sonoros generados en tiempo real que se adaptan a ti.
- **Funciones destacadas**: modos Focus, Relax, Sleep y Move; entradas personales (pulso en reposo vs. actual, temperatura exterior, pasos por minuto, luz natural); ciclos circadianos y ultradianos con fases de 20 minutos; temporizador de enfoque (Premium); colaboraciones con artistas; todo descargable offline.
- **Emoción / interacción / sonido / visual**: el sonido "vive" y no se repite. Pantalla minimalista que muestra la fase del día y qué entrada pesa más ahora.
- **Modelo**: Free Edition; Premium por 6,99 USD/mes o 39,99 USD/año en la web y vitalicio de 249,99 USD en la web o 124,99 USD en la App Store.
- **Plataforma**: iPhone, iPad, Mac, **Apple Vision**, Apple TV, Apple Watch, Android, Fire TV, Alexa y reproductor web.
- **Qué la hace premium**: la idea del "sonido que te conoce", contada con ciencia del ritmo biológico y omnipresente en todos los dispositivos.

**Brain.fm**
- **Qué es**: música funcional para enfoque, relajación y sueño, con modulación rítmica.
- **Funciones destacadas**: *neural phase-locking* patentado (modulaciones de amplitud por rangos de frecuencia según el estado buscado); intensidad de modulación ajustable; música por tipo de actividad; temporizadores. Cita un estudio revisado por pares (Woods et al., 2024, con autores afiliados a la empresa, conflicto declarado).
- **Modelo**: 14,99 USD/mes o 99,99 USD/año; prueba gratuita.
- **Plataforma**: web, iOS, Android y escritorio.
- **Qué la hace premium**: autoridad científica y control fino ("sube el efecto").

**TIDE** (Moreless)
- **Qué es**: sonidos de la naturaleza + temporizadores + meditación, con estética minimalista.
- **Funciones destacadas**: mezclas propias (lluvia, mar, bosque, fuego); Pomodoro; modo inmersivo con lista blanca de apps; seguimiento del sueño y grabación de ronquidos; alarma suave.
- **Plataforma**: iPhone, iPad, Mac, Apple Watch y Android.
- **Qué la hace premium**: fotografía de naturaleza a pantalla completa y una interfaz casi invisible.

**Portal**
- **Qué es**: "ventanas" inmersivas a lugares naturales reales.
- **Funciones destacadas**: más de 100 *portales* (Costa Rica, Islandia…); video de cine hasta 12K; **audio espacial con seguimiento de cabeza**; **iluminación inteligente** (Philips Hue, Nanoleaf, HomeKit) para teñir la habitación; *Circadian Flow*, que sigue el ritmo real del amanecer al atardecer; despertador con amanecer virtual; Pomodoro; respiración. Ganadora de un Webby.
- **Modelo**: suscripción *(precio no verificado)*.
- **Plataforma**: iPhone, iPad y Mac; la luz inteligente es solo en iOS *(Android no verificado)*.
- **Qué la hace premium**: calidad cinematográfica y la ampliación de la experiencia **a la habitación** (luz).

**Noisli** (web)
- 28 sonidos combinables con volumen propio; listas curadas por situación; *Oscillation*, que varía suavemente el volumen de cada capa; *Shuffle* entre combinaciones; temporizador por sesiones; editor de texto sin distracciones. **Lección**: pequeñas variaciones automáticas evitan la fatiga del bucle.

**myNoise** (Stéphane Pigeon)
- Cientos de generadores con 10 deslizadores por frecuencia o capa; **Animate**, que mueve los deslizadores solo con velocidad y profundidad ajustables; *Creation mode*; **calibración auditiva** por auriculares (prueba de audición y ecualización compensatoria). **Lección**: el control fino y el cuidado acústico generan una lealtad enorme.

**Rain Rain / Atmosphere** (mezcladores de ambiente)
- Rain Rain: más de 50 sonidos gratis, mezcla de hasta 3, oscilador, *Soften* (atenúa agudos), temporizador con fundido, Premium por 29,99 USD/año y banner publicitario.
- Atmosphere: entornos (playa, bosque, ciudad, submarino… y uno **"Oriental"**), pulsos binaurales e isocrónicos, importación de audio propio y anuncios eliminables (4,99 USD).
- **Lección**: el filtro *Soften* y la oscilación son trucos baratos que mejoran mucho la sensación.

**Mubert**
- Música generativa por IA: texto a música, **imagen a música** (detecta el ánimo de una imagen), streaming en tiempo real (WebRTC) en más de 150 estados de ánimo y API para productos (desde 49 USD/mes). **Lección**: el concepto "imagen → ánimo → música" es la versión en la nube de lo que EMOTION ENGINE ya hace localmente con "escena → sonido".

### 3.3 Audiovisual inmersivo y generativo

**teamLab Borderless** (Tokio, Azabudai Hills, reabierto en feb. de 2024)
- **Qué es**: un museo de arte digital sin mapa ni recorrido, con más de 70 instalaciones de luz, sonido y agua.
- **Funciones destacadas**: las obras **salen de sus salas**, se desplazan y se influyen entre sí; responden al movimiento de los visitantes; una misma sala nunca se repite. Incluye EN TEA HOUSE, donde el arte se vive bebiendo té.
- **Emoción / interacción / sonido / visual**: el cuerpo es la interfaz y el sonido "sintetiza todo" (según Takashi Kudo, de teamLab).
- **Modelo**: entradas presenciales.
- **Qué la hace premium**: continuidad sin bordes, impermanencia y sensibilidad estética japonesa. El récord Guinness de visitas refuerza su prestigio.

**Meow Wolf** (Santa Fe, Las Vegas, Denver, Grapevine, Houston…)
- **Qué es**: exposiciones permanentes de mundos explorables con una narrativa opcional.
- **Funciones destacadas**: recorrido libre (tocar, abrir, trepar); historia que puedes seguir a fondo o ignorar; puertas de nevera que llevan a otros mundos. En Houston, almohadillas táctiles programadas **en la misma tonalidad** que la orquesta cinética, e incluso ajustan el sonido vecino para que la mezcla sea armónica. *Perplexiplex* (con Moment Factory) usa un bosque proyectado con seguimiento de varios visitantes y 4 escenas de 4 min.
- **Qué la hace premium**: el descubrimiento ("¿qué hay detrás de esta puerta?") y un sonido diseñado para que **cualquier interacción suene bien**.

**TRIPP**
- **Qué es**: una plataforma de bienestar en XR y móvil.
- **Funciones destacadas**: más de 100 mundos inmersivos; respiración guiada por IA; **Kōkua**, coach de IA en 28 idiomas que genera una **imagen que refleja tu emoción**; viajes personalizados; preparación para el sueño; seguimiento de ánimo y actividad; uso tumbado.
- **Modelo**: móvil por 9,99 USD/mes o 49,99 USD/año (3 meses de prueba); planes XR mensual, anual y vitalicio.
- **Plataforma**: Meta Quest 2/3/3S/Pro, Apple Vision Pro, Samsung Galaxy XR, Pico, PS VR/VR2, HTC Vive Flow, iOS y Android.
- **Qué la hace premium**: inmersión total y artistas visuales reconocidos.

**Lumenate**
- **Qué es**: estimulación con luz parpadeante (la linterna del móvil contra los ojos cerrados) sincronizada con música, que produce visuales internos.
- **Funciones destacadas**: sesiones de relajación, sueño, enfoque y "emociones"; guía de IA para intenciones; diario; mezclas especiales de *Mind Games* de John Lennon; Rosamund Pike como directora creativa y voz; máscara LED opcional (Nova).
- **Modelo**: Lumenate Plus (App Store: de 6,99 a 79,99 USD); acceso gratuito a petición si el precio es un problema.
- **Riesgo**: luz intermitente, con contraindicación para epilepsia fotosensible.
- **Qué la hace premium**: la experiencia es **única para cada persona** porque la genera su propio sistema visual.

**Synesthesia** (VJ)
- 80 escenas integradas y más de 20 gratuitas en un *marketplace*; análisis de audio que traduce la música en acción visual; MIDI/OSC; importación de shaders (Shadertoy, ISF); programación en vivo; Syphon/Spout/NDI. Precio: 199 USD Standard y 399 USD Pro; prueba ilimitada con marca de agua. **Lección**: los **parámetros "macro"** con nombres expresivos y la reactividad automática son lo que permite que "cualquiera" haga visuales de calidad.

**TouchDesigner / Resolume** (herramientas profesionales)
- TouchDesigner: entorno nodal para visuales generativos e interactivos. Licencia no comercial gratis (hasta 1280×1280), Commercial por 600 USD y Pro por 2200 USD.
- Resolume: VJ y mapeo de proyecciones; Avenue por 299 € y Arena por 799 €.
- **Lección**: son el techo de expresividad. EMOTION ENGINE no compite aquí, pero puede tomar ideas como los presets, las escenas y el "modo actuación".

**Kaiber**
- Video generativo por IA con **Beat Sync** (sincronización automática con la música) y lienzo de generaciones; desde 10 USD/mes (Starter) y 29 USD/mes (Creator). **Lección**: el valor está en "sube tu canción y obtén un video que late con ella", algo que EMOTION ENGINE ya hace localmente con Sound Lab y la grabación de video.

**Spline**
- Diseño 3D interactivo en el navegador; estados, eventos y acciones sin código; exportación a Three.js, React y react-three-fiber; visionOS. Desde 12 USD por asiento al mes (Hobby). **Lección**: el estándar de pulido de materiales y la interacción suave en 3D web.

**Juguetes audiovisuales web: Patatap, Chrome Music Lab y Silk**
- **Patatap** (Jono Brandel + Lullatone): cada tecla de la A a la Z hace sonar un sonido y lanza una forma animada; varias paletas, cada una con su banco de sonidos; aviso de imágenes intermitentes.
- **Chrome Music Lab** (Google Creative Lab): 14 experimentos con Web Audio, sin cuenta y de código abierto. *Kandinsky* convierte el dibujo en sonido.
- **Silk** (Yuri Vishnevsky, música de Mat Jarvis): dibujo generativo con simetría, espejo, espiral y mezcla de colores; incluso un trazo torpe resulta bello.
- **Lección común**: respuesta inmediata, **imposible "hacerlo mal"**, paletas que unen color y sonido, cero onboarding.

**Juegos de calma y diseño emocional: Flower, Prune, Alto's Odyssey, Gris y Journey**
- **Flower** (thatgamecompany): sin texto; cada flor tocada suena en armonía con la música, que se adapta dinámicamente; diseñado para emociones positivas (está en la colección del Smithsonian).
- **Prune**: bonsái minimalista; música meditativa; "sin compras dentro de la app, sin monedas".
- **Alto's Odyssey – Zen Mode**: sin puntuación, monedas ni potenciadores, con banda sonora propia; *Photo Mode*.
- **Gris** (Nomada Studio): el mundo gris recupera **un color por etapa** (rojo, verde, azul, amarillo), en paralelo con el modelo de duelo de Kübler-Ross; contaron con un psicoterapeuta. Los colores **se mezclan**: lo vivido no se borra.
- **Journey**: compañero anónimo, sin chat ni nombres, que solo se comunica con **notas musicales**. Probaron un "pulgar abajo" y generaba estrés; con un sonido neutro, la gente interpretaba intenciones positivas.
- **Lección común**: la emoción se diseña con color, música y ritmo. Quitar puntuaciones convierte un juego en un lugar.

### 3.4 Filosofía oriental y contemplativa

**I Ching: App of Changes** (Brian Fitzgerald)
- Implementa el **algoritmo real de milenrama** (no lo simula con probabilidades de monedas); también monedas animadas, monedas propias y entrada manual; búsqueda tipo "11.16" (hexagrama 11 con líneas 1 y 6 mutantes); biblioteca de las 64 figuras y 384 líneas; traducción Wilhelm–Baynes "modernizada y de género neutro", Legge y chino original; diario; modo noche. iOS, Android y Kindle; de pago, con prueba de 10 días o 10 consultas.

**I Ching Oracle** (iOS)
- Tres monedas, seis lanzamientos de abajo arriba, **háptica distinta para yin y yang**, línea mutante marcada en dorado; hexagrama primario y "en el que se convierte"; nueva traducción al inglés desde la edición alemana de Wilhelm; diario con mapa de los 64 que muestra **qué hexagramas regresan**. Ofrece 2 interpretaciones de IA al día (con Claude), solo con consentimiento y desactivables.

**The I Ching or Book of Changes** (app con la edición Wilhelm/Baynes licenciada a Princeton University Press)
- Texto completo (libros I a III), monedas, milenrama, entrada rápida y manual, diario, trigramas y hexagramas relacionados. **Confirma que la traducción Wilhelm/Baynes requiere licencia.**

**Yi Jing App** y **I Ching – The Living Oracle** (código abierto)
- Yi Jing: lanzamiento agitando el móvil, milenrama o dados; diario por tema o hexagrama; varias traducciones (Wilhelm en alemán, Arnold en español, chino original) y más libros por compra dentro de la app.
- The Living Oracle: web/PWA offline, sin cuenta ni rastreo; las 64 figuras y 384 líneas con Legge (1882); **explorador de transformaciones** (cambias una línea y ves adónde lleva); constructor de trigramas; diario en IndexedDB con exportación; sonidos rituales y música ambiental opcionales; WCAG AA.

**Koda** (Tao Te Ching y clásicos taoístas)
- Un capítulo al día en inglés claro **con el chino original**; tocar cualquier carácter muestra el pinyin y su lectura; comparación de traducciones línea a línea; notas ancladas a la línea; **sentada guiada de 8 minutos por capítulo** (contexto → silencio con la imagen central y sonido de arroyo → cierre con **una palabra** sobre cómo te dejó); sentadas agrupadas por imagen (agua…); **cada día de práctica añade trazos a una pintura de tinta**. Freemium con Koda Pro (7 días de prueba). iOS y Android.

**One Tao Line / Tao Te Ching – Lao Tzu / Learn the Dao**
- One Tao Line: una línea al día en un widget de la pantalla de inicio o de bloqueo; al tocarla se abre el pasaje completo (Legge/Giles) y un **carácter chino como sello rojo** con lectura y audio; pago único.
- Tao Te Ching – Lao Tzu: Legge (1891) y Carus (1913) de dominio público, todo el texto gratis y la narración por pago único.
- Learn the Dao: memorizar con repetición espaciada (FSRS), **sin rachas ni insignias ni notificaciones**.

**Zen: ZenDaily, Zen: Buddhist Sutras y Zenify**
- ZenDaily: cita, kōan y práctica de un minuto al día; temporizador de zazen; interpretaciones contemporáneas "sin reducir el kōan a respuesta".
- Zen: Buddhist Sutras: cinco clásicos (Sutra del Corazón, Dhammapada…) gratis, leídos en voz alta; la **notificación diaria suena con el propio pasaje leído en chino**.
- Zenify: temporizador con campana de intervalo, sonidos y modos de enfoque y sueño. Su ficha está llena de palabras clave de la competencia: **ejemplo de lo que resta valor percibido**.

**Contenido oriental en las grandes plataformas**
- Headspace declara técnicas de raíz budista birmana y tibetana, renombradas para hacerlas accesibles. Calm publica sobre qigong y tai chi. Plum Village es la referencia de autenticidad de linaje.
- **Wu Xing (cinco fases)**: no se encontró ningún producto de consumo relevante que una los cinco elementos y las emociones con una experiencia sensorial; solo hay contenidos divulgativos de MTC y qigong. La correspondencia clásica es Madera–ira, Fuego–alegría, Tierra–preocupación, Metal–tristeza, Agua–miedo (fuentes divulgativas de MTC y la IEP para el concepto filosófico).

---

## 4. Matriz comparativa

Leyenda: ✅ = sí, fuerte · ◐ = parcial o limitado · — = no · **?** = no verificado.
EE = EMOTION ENGINE. HWF = How We Feel. IT = Insight Timer. PV = Plum Village.

| Capacidad | HWF | Calm | Headspace | IT | PV | Endel | Portal | TRIPP | Synesthesia | teamLab | Koda | **EE** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Registro de emociones | ✅ | ? | ◐ | ? | — | — | — | ✅ | — | — | ◐ | ✅ |
| Vocabulario emocional granular | ✅ | ? | ? | — | — | — | — | — | — | — | — | ◐ |
| Respiración guiada | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | — | ◐ | ✅ |
| Sonido adaptativo / generativo | — | — | — | — | — | ✅ | ◐ | ? | — | ◐ | — | ✅ |
| Reactividad a biometría / sensores | ◐ | ◐ | ✅ | — | — | ✅ | ◐ | ? | ◐ | ✅ | — | ◐ |
| Visuales generativos 3D en tiempo real | — | — | — | — | — | ? | ◐ | ✅ | ✅ | ✅ | — | ✅ |
| Interacción táctil / gestual expresiva | ◐ | — | ◐ | — | — | — | — | ◐ | ✅ | ✅ | — | ✅ |
| Narrativa / viajes guiados | — | ✅ | ✅ | ✅ | ✅ | — | ◐ | ✅ | — | ◐ | ✅ | ◐ |
| Contenido de filosofía oriental | — | ◐ | ◐ | ◐ | ✅ | — | — | — | — | ◐ | ✅ | ✅ |
| Personalización por IA | ◐ | ? | ✅ | — | — | ✅ | — | ✅ | — | — | — | — (por diseño) |
| Comunidad / social | ✅ | ? | ? | ✅ | — | — | — | ◐ | ◐ | ✅ | — | — |
| Offline | ◐ | ✅ | ◐ | ◐ | ✅ | ✅ | ? | ? | ✅ | — | ? | ◐ |
| Privacidad / local-first | ✅ | — | — | ◐ | ◐ | ◐ | ? | — | ✅ | — | ? | ✅ |
| Exportar / compartir creaciones | ◐ | — | — | ◐ | — | — | — | ◐ | ✅ | ◐ | — | ✅ |
| Accesibilidad (declarada) | ◐ | ◐ | ◐ | ? | ? | ? | ? | ◐ | ? | — | ? | ◐ |
| Gamificación / rachas | — | ◐ | ✅ | ◐ | — | — | — | ✅ | — | — | ◐ | — |
| Widgets / integraciones de salud y hogar | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ◐ | ◐ | — | ? | — |
| Multiplataforma / VR | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ◐ | — | ◐ | ◐ (web) |

Notas: en HWF el offline es ◐ porque Healthify indica que requiere internet aunque los datos son locales. En TRIPP la accesibilidad es ◐ porque se puede usar tumbado. En EE el offline es ◐ porque no hay PWA ni *service worker*: funciona en el cliente, pero hay que cargar la página. La accesibilidad de EE es ◐ porque tiene `prefers-reduced-motion` y ARIA parcial.

---

## 5. Brechas y oportunidades

### 5.1 Lo que los mejores hacen y EMOTION ENGINE no

1. **Vocabulario emocional granular con definiciones** (HWF, Apple State of Mind): cuadrícula energía × agrado, palabras con definición breve, palabras propias, "dónde lo siento en el cuerpo" y "qué influye".
2. **Estrategias sugeridas por emoción** (HWF): tras nombrar la emoción, una acción corta y concreta (respirar, mover el cuerpo, reencuadrar, contactar a alguien).
3. **Adaptación al contexto** (Endel, Portal): la hora del día, la estación y la luz cambian el paisaje y el sonido.
4. **Patrones en el tiempo** (Daylio *Year in Pixels*, HWF, Bearable): una vista sencilla de "cómo me he sentido" (año en píxeles con el color de cada emoción y paisajes más usados).
5. **Rituales de apertura y cierre** (Stoic mañana/noche, Koda "una palabra", Plum Village campana, Finch mañana/noche).
6. **Contenido guiado y curado** (Calm, Headspace, Koda): viajes de varios días, como 7 días con los cinco elementos u 81 capítulos del Tao.
7. **Iluminación y espacio físico** (Portal con Hue/Nanoleaf): llevar la escena a la habitación.
8. **Instalación y presencia diaria** (widgets de One Tao Line, notificación con voz del sutra): EE no es PWA, no es instalable y no tiene recordatorio opcional.
9. **Comunidad ligera** (HWF amigos, Insight Timer en vivo, Journey anónimo): compartir un paisaje-emoción con una persona elegida.
10. **Lanzamiento ritual del I Ching** (App of Changes, I Ching Oracle): método de milenrama fiel, háptica, líneas mutantes visibles, hexagrama "en el que se convierte" y mapa de recurrencias.

### 5.2 Lo que EMOTION ENGINE hace y pocos hacen (diferenciadores)

- **Síntesis total en el cliente**: los 16 paisajes 3D y su sonido se generan en vivo, sin archivos ni servidor. Endel genera sonido, pero no imagen; Portal y Calm reproducen grabaciones.
- **La persona es autora**: 31 parámetros, paletas, cámara, Story Worlds, comandos en lenguaje natural en español y exportación a imagen, video con audio o JSON. Las apps de bienestar son de consumo pasivo; las herramientas de autoría (Synesthesia, TouchDesigner) no tienen capa emocional.
- **Sound Lab**: une tu propia música o micrófono a los visuales, algo que en otros sitios solo se encuentra en herramientas de VJ de pago o en IA en la nube (Kaiber).
- **Privacidad radical y sin IA**: sin cuenta, sin rastreo y sin enviar textos a terceros, frente a Ebb, Kōkua y los mentores de Stoic, que procesan en la nube.
- **Español nativo**: pocas apps de esta categoría nacen en español; HWF acaba de añadirlo en mayo de 2026.
- **Gratis y en la web**: se abre con un enlace en cualquier dispositivo, sin tienda de apps.
- **Espacio libre en filosofía oriental**: nadie une Wu Xing, emociones, paisaje y sonido generativo. Hay un hueco claro para "el elemento que te acompaña hoy".

---

## 6. Recomendaciones priorizadas (solo análisis; NO implementar ahora)

| # | Funcionalidad | Inspirada en | Valor para la persona | Esfuerzo | Prioridad | Riesgos / notas |
|---|---|---|---|---|---|---|
| 1 | **Cuadrícula energía × agrado + palabras con definición** en "Sentir" (manteniendo las 9 categorías como puerta de entrada) | How We Feel, Apple State of Mind | Nombrar con precisión reduce la confusión emocional; más autoconocimiento | M | Alta | Redactar las definiciones con cuidado y sin lenguaje clínico. No copiar la lista ni el diseño de HWF/Yale (crear un vocabulario propio en español). Revisarlo con alguien de psicología. |
| 2 | **Paisaje que responde a la emoción nombrada** (paleta, tempo y densidad sonora; ej.: ansiedad → el ritmo se ralentiza poco a poco hacia la calma) | Gris, Flower, Endel | El paisaje "acompaña" en vez de solo decorar | M | Alta | No prometer efectos terapéuticos. Usar un lenguaje del tipo "te acompaña", nunca "te cura". |
| 3 | **Ritual de apertura y cierre**: campana, 3 respiraciones, y al final **una palabra** (más ligero / igual / más pesado) | Koda, Plum Village, Stoic | Sensación de práctica completa; datos simples para ver patrones | S | Alta | El sonido de campana debe ser sintetizado (sin licencias). Que sea opcional y se pueda omitir. |
| 4 | **Capa Wu Xing**: cinco elementos ↔ emociones ↔ estación ↔ color ↔ timbre, con un paisaje y un sonido por elemento (agua/miedo, madera/ira, fuego/alegría, tierra/preocupación, metal/tristeza) y ciclos de generación y control como transiciones | MTC (divulgación), teamLab (estética), Gris (color por etapa) | Marco simbólico rico y "místico" con coherencia interna; diferenciador único | M–L | Alta | **Respeto cultural**: presentarlo como tradición filosófica, sin afirmaciones médicas (la MTC no es diagnóstico). Usar caracteres chinos correctos (木火土金水) y revisión por una persona conocedora. Evitar estereotipos visuales (dragones genéricos, fuentes "chop suey"). |
| 5 | **Oráculo I Ching ritual**: milenrama fiel o tres monedas, líneas mutantes visibles, hexagrama derivado, explorador de transformaciones y diario local con mapa de recurrencias | I Ching App of Changes, I Ching Oracle, The Living Oracle | Pausa reflexiva profunda y belleza ritual | M | Media | **Licencias**: no usar Wilhelm/Baynes (con copyright). Usar Legge (dominio público), adaptar con traducción propia al español o redactar resúmenes originales. Enmarcarlo como reflexión, no adivinación ni consejo. |
| 6 | **Reflexiones del Tao Te Ching**: un capítulo al día (texto propio o de dominio público), carácter chino destacado como sello, sentada breve con un paisaje asociado | Koda, One Tao Line | Profundidad, continuidad diaria, valor cultural | M | Media | Traducciones con copyright (Mitchell, Le Guin, etc.) **no se pueden usar**; Legge (1891), Carus (1913) y Giles son de dominio público. Una traducción propia al español añadiría valor. |
| 7 | **Adaptación a la hora y la estación local** (amanecer, mediodía, ocaso, noche; las 24 estaciones solares chinas como capa opcional) | Endel (fases), Portal (*Circadian Flow*) | El paisaje se siente vivo y distinto cada vez | S–M | Media | Usar solo el reloj local (sin geolocalización) para mantener la privacidad. |
| 8 | **"Año en paisajes"**: vista anual de las emociones nombradas (colores y paisajes), todo local | Daylio *Year in Pixels*, I Ching Oracle (mapa de recurrencias) | Ver patrones sin gráficos clínicos | S–M | Media | Datos sensibles: sin exportar por defecto y con opción de borrar todo. Evitar interpretaciones automáticas. |
| 9 | **Respiración que se ve y se oye en el paisaje** (las olas, la aurora o el humo del incienso siguen el ritmo inhalar/exhalar; opcionalmente, ritmo detectado por micrófono) | Apple Mindfulness *Follow Your Breathing*, Headspace | Inmersión corporal y respiración más fácil de seguir | M | Media | Detectar la respiración por micrófono es poco fiable; que sea opcional y procesado solo en local. |
| 10 | **Instalable (PWA) y offline real** + recordatorio diario opcional ("la campana") | Plum Village (campana), widgets de One Tao Line, Medito (sin fricción) | Presencia cotidiana, uso sin conexión | M | Media | Notificaciones siempre con *opt-in*; nada de mecánicas de culpa. |
| 11 | **Modo zen/juego**: tocar el paisaje produce notas siempre en armonía (escala pentatónica), sin puntuación | Meow Wolf (mismo tono), Flower, Patatap, Alto's Zen Mode | Juego expresivo donde "no se puede hacer mal" | M | Media | Respetar `prefers-reduced-motion` y evitar destellos (aviso de fotosensibilidad). |
| 12 | **Compartir un paisaje-emoción** como enlace o video corto, sin cuenta (estado codificado en la URL) | Journey (conexión sin palabras), Silk, Song Maker | Expresar lo que sientes sin tener que explicarlo | S–M | Baja | No incluir notas privadas en lo compartido; dejar claro qué se comparte. |
| 13 | **Calibración auditiva y control "Soften"** (atenuar agudos), más oscilación sutil de capas | myNoise, Rain Rain, Noisli | Confort auditivo y menos fatiga en sesiones largas | S | Baja | Ninguno relevante. |
| 14 | **Iluminación del cuarto** (Web Bluetooth o API local de Hue) | Portal | Inmersión total en la habitación | L | Baja | Compatibilidad limitada en navegadores; complejidad y privacidad de la red local. |
| 15 | **WebXR** (modo VR o pasarela para Vision Pro y Quest) | TRIPP, Apple Environments | Inmersión máxima | L | Baja | Rendimiento, mareo, coste de mantenimiento; público pequeño. |

**Riesgos transversales**
- **Salud**: mantener el aviso "no es terapia". Evitar verbos clínicos ("tratar", "curar", "diagnosticar") y afirmaciones de eficacia sin estudios. Si se añaden emociones intensas, ofrecer recursos de ayuda en crisis por país (sin rastreo).
- **Privacidad**: todo lo nuevo debe seguir siendo local; los datos emocionales son de categoría especial (RGPD art. 9) si alguna vez salieran del dispositivo.
- **Respeto cultural**: citar las fuentes, explicar el contexto (taoísmo, confucianismo, budismo chan/zen son tradiciones distintas), no mezclar símbolos japoneses y chinos sin criterio y evitar el exotismo. Una persona revisora con conocimiento cultural es lo ideal.
- **Licencias**: textos de dominio público (Legge, Carus, Giles) o traducción o redacción propia. Sonidos sintetizados (ya es el enfoque actual). Tipografías CJK con licencia abierta (por ejemplo, Noto Serif SC u otra con licencia OFL) para los caracteres.
- **Fotosensibilidad**: cualquier efecto estroboscópico (como Lumenate o Patatap) necesita un aviso y debe estar desactivado con `prefers-reduced-motion`.

---

## 7. Principios de diseño "premium" observados

**Tipografía**
- Serif o humanista para los textos contemplativos (Koda, Stoic) y sans limpia para la interfaz. Pocas familias.
- En el contenido oriental, el **carácter chino como protagonista** (sello rojo en One Tao Line, chino al lado del texto en Koda, nombres como 中孚 en I Ching Oracle), con pinyin y significado al tocar. Nunca como simple decoración.
- Mucho aire: texto corto, interlineado generoso, una idea por pantalla.

**Movimiento**
- Lento, continuo y orgánico: la flor que pulsa en Mindfulness de Vision Pro, la tinta que se expande en Gris, las obras que fluyen entre salas en teamLab.
- Transiciones como "respiraciones" (expandir/contraer) y no como cortes.
- Variación sutil e infinita para evitar la sensación de bucle (*Oscillation* de Noisli, *Animate* de myNoise, generación de Endel).

**Diseño sonoro**
- **Todo suena en armonía**: notas en la misma tonalidad o escala (Meow Wolf, Flower, el *chirp* de Journey).
- Un **timbre-firma** por momento ritual: campana (Plum Village, Insight Timer), arroyo (Koda), sutra leído (Zen Sutras).
- Capas que se adaptan y no saturan; filtros suaves (*Soften*), espacialización y fundidos largos.
- Cuidado acústico explícito (calibración de myNoise, audio espacial de Portal).

**Onboarding**
- Valor en segundos y sin cuenta (Medito: "medita en menos de 30 s"; Chrome Music Lab: "sin cuenta"; HWF: sin registro).
- Una sola pregunta inicial, del tipo "¿cómo estás ahora?" (Balance, HWF), en lugar de formularios.
- Enseñar haciendo: la primera interacción ya es la experiencia (Silk, Patatap).

**Tono del copy**
- Breve, cálido y en segunda persona: "Breathe in. Let go." (Oak), "Nothing to get right" (Koda), "A bell rings. You breathe."
- Transparente sobre lo que **no** se hace: "No ads. No AI." (Insight Timer), "sin rachas ni notificaciones" (Learn the Dao), "nada se envía salvo que lo actives" (Zen Sutras).
- Sin culpa ni presión: el cuidado como invitación (Finch), sin lenguaje clínico.
- Cero relleno de palabras clave; el contraejemplo es la ficha de Zenify.

**Rituales**
- **Apertura**: sostener la pregunta un momento (I Ching Oracle) o cerrar los ojos (Lumenate).
- **Cuerpo central** de duración elegida (Oak, de 5 min a 24 h).
- **Cierre** con una palabra o un gesto (Koda) y la reflexión nocturna (Stoic, Finch).
- **Huella acumulativa no competitiva**: la pintura de tinta que crece (Koda), el año en píxeles (Daylio), el mapa de hexagramas recurrentes (I Ching Oracle). Es una alternativa elegante a las rachas.
- **Ritmo del día**: mañana y noche (Stoic), fases circadianas (Endel), amanecer virtual (Portal).

**Ética como valor percibido**
- Gratuidad con propósito (Medito, Plum Village, HWF), beca sin preguntas (Waking Up), acceso gratuito a petición (Lumenate) y privacidad por defecto. En este sector, la confianza **es** parte del lujo.

---

## 8. Fuentes

**Emociones y bienestar**
- https://howwefeel.org/?isrc=fizz
- https://howwefeel.org/privacy
- https://howwefeel.org/changelog
- https://howwefeel.org/mood-meter
- https://play.google.com/store/apps/details?id=org.howwefeel.moodmeter
- https://apps.apple.com/us/app/how-we-feel/id1562706384
- https://healthify.nz/apps/h/how-we-feel-app
- https://productivity-apps.com/apps/how-we-feel
- https://medicine.yale.edu/news-article/the-how-we-feel-app-helping-emotions-work-for-us-not-against-us
- https://daylio.net/
- https://daylio.net/faq/docs/daylio-faq/about/daylio-premium-features
- https://play.google.com/store/apps/details?hl=en_US&id=net.daylio
- https://www.routinery.app/blog/best-self-care-app-daily-routine-pet-apps-mood-journals-routine-planners-compared
- https://herfound.com/compare/daylio-vs-finch
- https://finchcare.com/about-finch
- https://help.finchcare.com/hc/en-us/articles/37780200600589-Benefits-of-Finch-Plus
- https://help.finchcare.com/hc/en-us/articles/38755205001869-Finch-Plus-Pricing
- https://play.google.com/store/apps/details?hl=en_US&id=com.finch.finch
- http://www.getstoic.com/
- https://www.getstoic.com/features
- https://help.getstoic.com/premium-ai-features/xcBoxz1TZA2bdrEzFsGkhJ/premium-ai-subscription/6f9eBdDY7nj4ZYuAFi7UMj
- https://darlings.ai/blog/stoic-app-review
- https://toolgpa.com/tools/stoic/pricing
- http://pocketsquare.io/blog/best-ai-journaling-app
- https://toolresearcher.com/compare/reflectly-vs-stoic
- https://reflectly.app/
- https://darlings.ai/blog/reflectly-review
- https://bearable.app/
- https://bearable.app/support/common-questions/bearable-free-vs-premium-features
- https://bearable.app/support/common-questions/can-you-see-what-i-enter-into-the-app
- https://apps.apple.com/us/app/bearable-symptom-tracker/id1482581097
- https://painapp.health/compare/bearable-alternative
- https://www.calm.com/
- https://www.calm.com/sleep
- https://www.calm.com/blog/calm-sleep-press-release
- https://www.calm.com/blog/what-is-qigong
- https://apps.apple.com/us/app/calm/id571800810
- https://www.theguardian.com/thefilter-us/2025/nov/03/best-meditation-apps
- https://apkafe.com/calm-headspace-which-app-fits-you-best
- https://sea.mashable.com/social-good/22914/one-of-these-7-meditation-apps-could-be-right-for-you
- https://www.headspace.com/ai-mental-health-companion
- https://www.headspace.com/headspace-subscription/ebb
- https://www.headspace.com/integrations/apple-watch
- https://www.headspace.com/articles/headspace-unveils-new-apple-watch-experience
- https://www.headspace.com/meditation/techniques?origin=meditation-cat
- http://www.balanceapp.com/
- https://support.balanceapp.com/hc/en-us/articles/4407700854171-What-is-Balance
- https://www.mindkindly.com/articles/is-balance-app-free
- https://www.insighttimer.com/
- https://help.insighttimer.com/support/solutions/articles/67000664765-what-free-features-does-insight-timer-offer-
- https://help.insighttimer.com/support/solutions/articles/67000664579-how-much-does-insight-timer-cost-
- http://goodlisticle.com/blog/mindfulness-meditation-apps
- https://www.nytimes.com/wirecutter/reviews/best-meditation-apps
- https://www.wakingup.com/
- https://plumvillage.app/about-the-plum-village-app
- https://play.google.com/store/apps/details?id=org.plumvillageapp
- https://www.oakmeditation.com/
- https://apps.apple.com/us/app/oak-meditation-breathing/id1210209691
- https://meditofoundation.org/medito-app
- https://meditofoundation.org/free-meditation-app
- https://github.com/meditohq/medito-app
- https://mindfulsuite.com/reviews/best-meditation-apps
- https://appsweighed.com/free-meditation-apps-without-a-subscription
- https://support.apple.com/guide/iphone/log-your-state-of-mind-iph6a6decb13/17.0/ios/17.0
- https://www.apple.com/newsroom/2023/06/apple-provides-powerful-insights-into-new-areas-of-health
- https://www.apple.com/newsroom/2024/06/visionos-2-brings-new-spatial-computing-experiences-to-apple-vision-pro
- https://developer.apple.com/videos/play/wwdc2024/10109
- https://techcrunch.com/2024/01/31/apple-vision-pros-secret-weapon-mindfulness

**Sonido generativo y adaptativo**
- https://endel.zendesk.com/hc/en-us/articles/360012517639-How-Endel-Works
- https://endel.zendesk.com/hc/en-us/articles/360011955640-Personal-Inputs
- https://apps.apple.com/us/app/endel-focus-sleep-sounds/id1346247457
- https://payment.endel.io/offers/basic
- https://toolresearcher.com/software/endel/pricing
- https://www.novafocus.io/compare/brain-fm-vs-endel
- https://www.brain.fm/
- https://www.brain.fm/pricing
- https://www.brain.fm/blog/how-neural-phase-locking-works
- https://brainfm.helpscoutdocs.com/article/16-science
- https://apps.apple.com/us/app/tide-sleep-focus-meditation/id1077776989
- https://tide.fm/en
- https://play.google.com/store/apps/details?hl=en_US&id=io.moreless.tide
- http://portal.app/
- https://apps.apple.com/us/app/portal-escape-into-nature/id1436994560
- https://www.noisli.com/features
- https://www.noisli.com/how-it-works
- https://mynoise.net/Android/EN/FAQ.php
- https://www.rainrainapp.com/
- https://apps.apple.com/us/app/rain-rain-sleep-sounds/id478687481
- https://apps.apple.com/us/app/atmosphere-relaxing-sounds/id1259186300
- https://play.google.com/store/apps/details?id=com.peakpocketstudios.atmosphere
- https://appbriefs.com/sleep-sounds-apps
- https://mubert.ai/pricing
- https://mubert.com/api
- https://mubert.com/api/docs

**Inmersivo y generativo audiovisual**
- https://www.teamlab.art/faq/tokyo
- https://www.gotokyo.org/en/spot/1742/index.html
- https://www.musa.guide/en/discover/tokyo/teamlab-borderless
- https://news.artnet.com/art-world/teamlab-experience-tokyo-2428274
- http://meowwolf.com/about/projects
- https://meowwolf.com/ai-instructions
- http://meowwolf.com/blob/music-sound-technology-houston
- https://blooloop.com/immersive/in-depth/meow-wolf-the-real-unreal
- https://www.commarts.com/project/33941/perplexiplex
- https://www.tripp.com/support
- https://www.tripp.com/trippvr
- https://www.tripp.com/app
- https://help.tripp.com/en/articles/3222421-how-much-is-tripp
- https://help.tripp.com/en/articles/10562719-what-is-tripp-mobile
- https://apps.apple.com/us/app/lumenate-explore-relax/id1538397461
- https://play.google.com/store/apps/details?id=com.lumenate.lumenateaa
- https://vagusnerverelax.com/listings/lumenate
- https://synesthesia.live/
- https://synesthesia.live/features
- https://www.getsynesthesia.com/pricing
- https://derivative.ca/UserGuide/Licensing
- https://resolume.com/shop
- https://makemusic.video/vj-software
- https://kaiber.ai/pricing
- https://spline.design/web
- https://docs.spline.design/basics/what-is-spline
- https://spline.design/pricing
- http://www.patatap.com/
- https://www.jono.fyi/Patatap
- http://weavesilk.com/
- https://synfield.space/stories/cool-interactive-websites
- https://github.com/googlecreativelab/chrome-music-lab
- https://experiments.withgoogle.com/music-lab
- https://musiclab.chromeexperiments.com/
- https://en.wikipedia.org/wiki/Flower_(video_game)
- https://thatgamecompany.com/flower
- https://thatgamecompany.com/journey
- https://www.theverge.com/2022/3/13/22972989/journey-10-year-anniversary-multiplayer-jenova-chen-austin-wintory
- https://www.gamedeveloper.com/design/how-i-journey-i-eliminated-online-toxicity-with-a-simple-ping
- https://prunegame.com/press/prune.html
- https://noodlecake.com/games/altos-odyssey
- https://altosodyssey.com/press
- https://www.polygon.com/2018/12/15/18138073/gris-game-art-music-gameplay-nomada-studio
- https://www.gamesindustry.biz/the-beauty-and-meaning-of-gris
- https://media.gdcvault.com/gdc2025/GNR/Papers/2025GDCNarrativeSummit_GRIS_Drexel_OliverKim_Paper.pdf
- https://www.atlantis-press.com/article/125967805.pdf

**Filosofía oriental y contemplativa**
- https://apps.apple.com/us/app/the-i-ching-or-book-of-changes/id458905864
- https://www.ichingappofchanges.com/
- https://play.google.com/store/apps/details?hl=en_US&id=net.brian_fitzgerald.changes
- https://ichingoracle.app/
- https://apps.apple.com/us/app/yi-jing/id311377342
- https://github.com/Jalam1001/i-ching-living-oracle
- https://www.tripodterra.com/articles/best-i-ching-apps-2026
- https://koda.earth/
- https://apps.apple.com/us/app/koda-taoist-wisdom/id6760995455
- https://apps.apple.com/us/app/one-tao-line-tao-te-ching/id6837988468
- https://apps.apple.com/us/app/tao-te-ching-lao-tzu/id6768695168
- https://skylarkcreations.com/projects/learn-the-dao
- https://zendaily.app/
- https://apps.apple.com/us/app/%E7%A6%AA%E8%AA%9E-%E5%BF%83%E7%B6%93-%E9%87%91%E5%89%9B%E7%B6%93-%E6%B3%95%E5%8F%A5%E7%B6%93-%E5%85%AD%E7%A5%96%E5%A3%87%E7%B6%93-%E7%A5%96%E5%B8%AB%E5%81%88%E9%A0%8C/id6805272436
- https://apps.apple.com/us/app/zenify-meditation-sleep-app/id1103551545
- https://iep.utm.edu/wuxing
- https://yicangmed.com/en/five-elements
- https://theorigininstitute.com/articles/emotional-balance-qigong
- https://www.nccih.nih.gov/health/qigong-what-you-need-to-know
