# J.A.R.V.I.S. · Asistente personal

Un asistente al estilo del JARVIS de Iron Man: te habla, te escucha, recuerda todo lo que le cuentas,
organiza tu agenda y te explica cualquier cosa en una pizarra. Funciona en tu ordenador.

## Instalación (Windows)
1. **Solo la primera vez:** doble clic en **`INSTALAR (Windows).bat`**. Instala:
   - **Ollama** y el modelo `llama3.2:3b` (la IA local, ≈ 2 GB)
   - **Obsidian** y una bóveda en `Documentos\Jarvis Memoria` (la memoria infinita)
   - El icono **Jarvis** en el Escritorio y el menú Inicio
2. **Cada vez:** abre el icono **Jarvis**. Se abre en su propia ventana, como una aplicación.

> Si Windows muestra «Windows protegió su PC»: *Más información → Ejecutar de todas formas*.

## Primeros pasos dentro de Jarvis
1. **Ajustes → Tú:** escribe tu nombre.
2. **Ajustes → Cerebros de IA:** activa al menos una IA gratis (ver abajo). Si no, usa Ollama.
3. **Memoria → Conectar bóveda de Obsidian:** elige la carpeta `Documentos\Jarvis Memoria`.
4. Pulsa el micrófono (o **Ctrl + Espacio**) y háblale.

## IAs gratis (conversaciones sin límite)
Jarvis puede usar varias IAs gratuitas a la vez. Usa la primera; si se queda sin cupo gratis o falla,
**salta sola a la siguiente** y, al final, a Ollama en tu ordenador. Así nunca se corta.

| IA | Dónde conseguir la clave gratis |
|---|---|
| **Groq** (muy rápida) | console.groq.com/keys |
| **Google Gemini** (muy lista) | aistudio.google.com/apikey |
| **OpenRouter** (modelos «:free») | openrouter.ai/keys |
| **Cerebras** (rapidísima) | cloud.cerebras.ai |
| **Mistral** | console.mistral.ai/api-keys |

| **GitHub Models** (GPT-4.1, Llama…) | github.com/settings/personal-access-tokens (permiso «Models») |
| **NVIDIA NIM** | build.nvidia.com |
| **Cohere** | dashboard.cohere.com/api-keys |
| **SambaNova** | cloud.sambanova.ai/apis |
| **Hugging Face** | huggingface.co/settings/tokens |
| **Otro** | cualquier servicio compatible con OpenAI (lista: github.com/cheahjs/free-llm-api-resources) |

Crea la clave en la web, pégala en **Ajustes → Cerebros de IA** y pulsa **Probar**.
Si una IA no acepta conexiones directas desde la página, Jarvis la usa a través de su servidor local.

## Datos reales (gratis y sin clave)
Jarvis consulta solo estas APIs públicas cuando tu pregunta lo necesita:
**el tiempo** (Open-Meteo), **qué/quién es…** (Wikipedia), **cambio de moneda** (Frankfurter/BCE),
**festivos de España** (Nager.Date) y **chistes** (JokeAPI). Pon tu ciudad en Ajustes → Tú.

## Actualizaciones automáticas
Si `sistema/actualizar.json` tiene un repositorio de GitHub, Jarvis comprueba al abrirse si hay
versión nueva (`version.txt`), la descarga, la instala sin tocar tus datos y te avisa.
Las claves se guardan solo en tu ordenador. Con **Solo local** Jarvis usa únicamente Ollama (privado y sin internet).

## Apartados
- **Jarvis:** el núcleo que se mueve al hablar y al escucharte, la conversación y tus paneles (hoy, cuenta atrás al próximo examen, telemetría).
  Jarvis puede **actuar solo**: recordar datos tuyos, **apuntar tareas en tu agenda** («apúntame el examen de química el lunes a las 10») y abrir la pizarra.
- **Pizarra:** pregúntale un ejercicio o una duda y lo resuelve como un profesor: datos, idea, pasos numerados, cálculos, errores típicos, resultado recuadrado y resumen, mientras te lo explica en voz alta. Marca «duda sobre la pizarra actual» para preguntar sobre un paso.
- **Agenda:** semana de lunes a domingo, tipos (examen, entrega, deberes…), repeticiones semanales.
- **Estudio:** tus apuntes por asignatura; Jarvis te los explica, resume, hace esquemas, test, tarjetas o los lleva a la pizarra.
- **Memoria:** todo lo que Jarvis sabe de ti. Búsqueda en toda su memoria (también en tus notas de Obsidian).

## Memoria infinita con Obsidian
Con la bóveda conectada, Jarvis escribe en la carpeta `Jarvis/` de tu bóveda:
`Perfil.md`, `Agenda.md`, `Recuerdos/AAAA-MM-DD.md`, `Conversaciones/`, `Apuntes/<asignatura>/` y `Pizarra/`.
Además **lee todas las notas de la bóveda** (también las tuyas) y usa las relevantes al responder.
Las conversaciones largas se resumen solas y pasan a la memoria: la conversación puede durar para siempre.

> Windows pide confirmar el acceso a la carpeta cada vez que abres Jarvis: pulsa **«⚠ Reconectar Obsidian»** arriba.

## Colores y núcleo
El núcleo es una masa viva de miles de micropartículas (estilo simbionte): respira en espera, se pone
**verde** cuando te escucha, gira cuando piensa y saca tentáculos al hablar. Cambia el color en
**Ajustes → Tú → Color de Jarvis**: Rojo Stark, Azul reactor, Celeste, Holograma, Nebulosa, Oro Mark o Sakura.

## Voz
- **Escucharte:** Jarvis se abre en `http://localhost:8735` (un mini-servidor solo de tu PC) para que el
  navegador permita el micrófono y recuerde el permiso. Con una clave gratis de **Groq** usa **Whisper**
  (el reconocimiento más preciso); si no, el dictado del navegador.
- **Hablar:** con **ElevenLabs** (Ajustes → Voz premium) suena como una persona; por defecto la voz
  «Daniel» (británica, la más parecida al JARVIS de las películas). Sin clave usa la voz de Windows.
- Todo funciona igual en la **Pizarra**: dicta la pregunta con el micrófono y el profesor la explica en voz alta.

## Que Jarvis te haga caso
- **Tu petición manda.** La agenda y la memoria solo se usan cuando la pregunta va sobre ti. Si pides algo
  para otra persona o un ejemplo («horario para un niño de 5 años»), Jarvis no mezcla tus datos.
- **Tu agenda es tuya.** Jarvis solo apunta tareas cuando se lo pides («apúntame…», «recuérdame…»).
  Si cree que algo debería ir a tu agenda, te lo propone con un botón **Añadir**.
- **Banco de pruebas** (Ajustes): 29 preguntas con corrección automática para ver si tu cerebro de IA hace caso,
  respeta formatos y apunta bien las fechas. Úsalo para comparar Ollama, Groq, Gemini…
  Los modelos pequeños (llama3.2:3b) fallan más; con Groq o Gemini (gratis) acierta mucho más.

## Atajos
- **Ctrl + Espacio:** hablar con Jarvis · **Esc:** que se calle
- **Ajustes → Voz → Conversación continua:** Jarvis vuelve a escucharte después de hablar (manos libres).

## Problemas frecuentes
- **El cerebro aparece en rojo:** no hay IA disponible. Activa una IA gratis o abre Jarvis desde su icono (arranca Ollama).
- **Una IA gratis da error al Probar:** revisa la clave; si dice «cupo agotado», Jarvis usará otra mientras tanto.
- **El micrófono no funciona:** permite el micrófono cuando Jarvis lo pida; el dictado necesita internet.
- **Mac/Linux:** usa los archivos `INSTALAR`/`INICIAR` de tu sistema (sin icono de aplicación).
