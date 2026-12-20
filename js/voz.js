/* ============================================================================
   VOZ DE JARVIS
   HABLAR:   voces del sistema / de Edge (prefiere voz masculina española
             natural, p. ej. «Microsoft Álvaro Online (Natural)»).
   ESCUCHAR: dos motores
     - «whisper»:   graba tu voz y la transcribe con Whisper de Groq (gratis,
                    muy preciso). Se usa si hay clave de Groq.
     - «navegador»: dictado del propio navegador (Edge/Chrome), con texto en
                    directo mientras hablas.
     - «auto»:      Whisper si hay clave de Groq; si no, el navegador.
   ============================================================================ */
window.J = window.J || {};

J.voz = (function () {
  var Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;
  var escuchando = false, cancelarEscucha = null;
  var flujoMic = null, audioCtx = null, analizador = null;

  /* ------------------------------ HABLAR ------------------------------ */
  /* Motor premium: ElevenLabs (si hay clave). Si falla: voces de Windows/Edge. */
  var vocesListas = null;
  function cargarVoces() {
    if (!("speechSynthesis" in window)) return Promise.resolve([]);
    var v = speechSynthesis.getVoices();
    if (v.length) return Promise.resolve(v);
    if (vocesListas) return vocesListas;
    vocesListas = new Promise(function (ok) {
      var fin = function () { ok(speechSynthesis.getVoices()); };
      speechSynthesis.addEventListener("voiceschanged", fin, { once: true });
      setTimeout(fin, 1500);
    });
    return vocesListas;
  }

  function puntuar(v) {
    var n = v.name, p = 0;
    if (/^es/i.test(v.lang)) p += 100; else return -1;
    if (/es-ES/i.test(v.lang)) p += 30;
    if (/Natural|Online|Neural/i.test(n)) p += 40;            // voces neuronales de Edge
    if (/[ÁA]lvaro|Pablo|Jorge|Ra[uú]l|Dario|Dar[ií]o|Gerardo|Jorge|Arnau|Enrique|Diego|Tom[aá]s|male|hombre/i.test(n)) p += 60; // masculinas
    if (/Helena|Laura|Elvira|Monica|M[oó]nica|Paulina|Sabina|Dalia|Elena|female|mujer|Google español$/i.test(n)) p -= 40;
    return p;
  }

  function listaVoces() {
    return cargarVoces().then(function (voces) {
      return voces.slice().sort(function (a, b) { return puntuar(b) - puntuar(a); });
    });
  }

  function elegirVoz(voces) {
    var nombre = J.datos.ajustes.vozNombre;
    if (nombre) {
      var elegida = voces.find(function (v) { return v.name === nombre; });
      if (elegida) return elegida;
    }
    var ordenadas = voces.filter(function (v) { return puntuar(v) > 0; }).sort(function (a, b) { return puntuar(b) - puntuar(a); });
    return ordenadas[0] || null;
  }

  function limpiar(texto) {
    return String(texto)
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/\[\[[^\]]*\]\]/g, " ")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/[#*`>_|~]/g, " ")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ---------- ElevenLabs (voz premium) ---------- */
  var VOZ_DEFECTO = "onwK4e9ZLuTAKqWW03F9"; // «Daniel»: británica, grave, muy «Jarvis»
  var ctxSalida = null, anSalida = null, fuenteActual = null, avisoEleven = false;

  function eleven() {
    var a = J.datos.ajustes;
    a.eleven = a.eleven || { clave: "", voz: VOZ_DEFECTO, modelo: "eleven_flash_v2_5", activo: false };
    return a.eleven;
  }
  function usarEleven() { var e = eleven(); return e.activo && e.clave; }

  function salida() {
    if (!ctxSalida) {
      ctxSalida = new (window.AudioContext || window.webkitAudioContext)();
      anSalida = ctxSalida.createAnalyser();
      anSalida.fftSize = 256;
      anSalida.smoothingTimeConstant = 0.55;
      anSalida.connect(ctxSalida.destination);
      J.nucleo.usarSalida && J.nucleo.usarSalida(anSalida);
    }
    if (ctxSalida.state === "suspended") ctxSalida.resume();
    return ctxSalida;
  }
  // El navegador solo deja sonar audio tras un clic: se «despierta» en el primero
  document.addEventListener("pointerdown", function () { try { salida(); } catch (e) {} }, { once: true });

  async function sintetizar(texto) {
    var e = eleven();
    var cuerpo = {
      text: texto,
      model_id: e.modelo || "eleven_flash_v2_5",
      voice_settings: {
        stability: 0.45, similarity_boost: 0.8, style: 0.1, use_speaker_boost: true,
        speed: Math.min(1.2, Math.max(0.7, J.datos.ajustes.velocidadVoz || 1.1)),
      },
    };
    if (/v2_5/.test(cuerpo.model_id)) cuerpo.language_code = "es";
    var r = await J.ia.pedirRed("https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(e.voz || VOZ_DEFECTO) + "?output_format=mp3_44100_128", {
      method: "POST",
      headers: { "xi-api-key": e.clave, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify(cuerpo),
    });
    if (!r.ok) {
      var t = await r.text().catch(function () { return ""; });
      var err = new Error(/quota/i.test(t) ? "se acabó el saldo gratis de este mes" : r.status === 401 ? "clave no válida o sin permiso de «Text to Speech»" : "error " + r.status);
      err.estado = r.status;
      throw err;
    }
    var datos = await r.arrayBuffer();
    return salida().decodeAudioData(datos);
  }

  function reproducir(buffer) {
    return new Promise(function (ok) {
      var c = salida();
      var src = c.createBufferSource();
      src.buffer = buffer;
      src.connect(anSalida);
      src.onended = function () { if (fuenteActual === src) fuenteActual = null; ok(); };
      fuenteActual = src;
      src.start();
    });
  }

  function trocearParaVoz(limpio, tam) {
    var frases = limpio.match(/[^.!?;:]+[.!?;:]*|\S+/g) || [limpio];
    var bloques = [], actual = "";
    frases.forEach(function (f) {
      if ((actual + " " + f).length > tam && actual) { bloques.push(actual); actual = f; }
      else actual = actual ? actual + " " + f : f;
    });
    if (actual) bloques.push(actual);
    // el primer trozo corto: empieza a hablar antes
    if (bloques.length && bloques[0].length > 140) {
      var corte = bloques[0].search(/[,;:]\s/);
      if (corte > 30 && corte < 140) { bloques.splice(0, 1, bloques[0].slice(0, corte + 1), bloques[0].slice(corte + 2)); }
    }
    return bloques;
  }

  async function hablarEleven(limpio, miTurno) {
    var bloques = trocearParaVoz(limpio, 260);
    var pendientes = [];
    function pedir(i) { if (i < bloques.length && !pendientes[i]) pendientes[i] = sintetizar(bloques[i]); return pendientes[i]; }
    J.nucleo.estado("hablando");
    for (var i = 0; i < bloques.length; i++) {
      pedir(i); pedir(i + 1);            // pide el siguiente mientras suena el actual
      var buf = await pendientes[i];
      if (miTurno !== turno) return;
      await reproducir(buf);
      if (miTurno !== turno) return;
    }
  }

  var turno = 0;
  /* Habla un texto. Devuelve una promesa que se resuelve al terminar. */
  function hablar(texto, forzar) {
    var miTurno = ++turno;
    detenerAudio();
    var limpio = limpiar(texto).slice(0, 5000);
    if ((!J.datos.ajustes.voz && !forzar) || !limpio) return Promise.resolve();
    if (usarEleven()) {
      return hablarEleven(limpio, miTurno).then(function () {
        if (miTurno === turno && J.nucleo.actual() === "hablando") J.nucleo.estado("espera");
      }).catch(function (e) {
        if (miTurno !== turno) return;
        if (!avisoEleven) { J.aviso("ElevenLabs: " + e.message + ". Uso la voz de Windows.", true); avisoEleven = true; setTimeout(function () { avisoEleven = false; }, 60000); }
        return hablarSistema(limpio, miTurno);
      });
    }
    return hablarSistema(limpio, miTurno);
  }

  function hablarSistema(limpio, miTurno) {
    return new Promise(function (ok) {
      if (!("speechSynthesis" in window)) return ok();
      speechSynthesis.cancel();
      cargarVoces().then(function (voces) {
        // Pequeña pausa tras cancel(): evita que Chrome/Edge se queden mudos
        setTimeout(function () {
          if (miTurno !== turno) return ok();
          var bloques = trocearParaVoz(limpio, 220);
          var voz = elegirVoz(voces);
          var restantes = bloques.length;
          J.nucleo.estado("hablando");
          var vigilante = setInterval(function () {
            if (speechSynthesis.speaking && !speechSynthesis.paused) { speechSynthesis.pause(); speechSynthesis.resume(); }
          }, 10000);
          bloques.forEach(function (b) {
            var u = new SpeechSynthesisUtterance(b.trim());
            u.lang = voz ? voz.lang : "es-ES";
            if (voz) u.voice = voz;
            u.rate = J.datos.ajustes.velocidadVoz || 1.25;
            u.pitch = J.datos.ajustes.tonoVoz || 0.9;
            u.onboundary = function () { J.nucleo.pulso(0.9); };
            u.onend = u.onerror = function () {
              if (--restantes <= 0) {
                clearInterval(vigilante);
                if (J.nucleo.actual() === "hablando") J.nucleo.estado("espera");
                ok();
              }
            };
            speechSynthesis.speak(u);
          });
        }, 120);
      });
    });
  }

  function detenerAudio() {
    if (fuenteActual) { try { fuenteActual.stop(); } catch (e) {} fuenteActual = null; }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }

  function callar() {
    turno++;
    detenerAudio();
    if (J.nucleo.actual() === "hablando") J.nucleo.estado("espera");
  }

  /* Voces disponibles en la cuenta de ElevenLabs */
  async function vocesEleven() {
    var e = eleven();
    var r = await J.ia.pedirRed("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": e.clave } });
    if (!r.ok) throw new Error(r.status === 401 ? "clave no válida" : "error " + r.status);
    var j = await r.json();
    return (j.voices || []).map(function (v) {
      var l = v.labels || {};
      return { id: v.voice_id, nombre: v.name, detalle: [l.gender, l.accent, l.age, l.description || l.descriptive].filter(Boolean).join(", ") };
    });
  }

  /* ------------------------------ MICRÓFONO ------------------------------ */
  async function abrirMicrofono() {
    if (flujoMic) return flujoMic;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Este navegador no da acceso al micrófono.");
    flujoMic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    var fuente = audioCtx.createMediaStreamSource(flujoMic);
    analizador = audioCtx.createAnalyser();
    analizador.fftSize = 512;
    analizador.smoothingTimeConstant = 0.6;
    fuente.connect(analizador);
    J.nucleo.usarMicrofono(analizador);
    return flujoMic;
  }
  function cerrarMicrofono() {
    if (flujoMic) flujoMic.getTracks().forEach(function (t) { t.stop(); });
    flujoMic = null;
    if (audioCtx) audioCtx.close().catch(function () {});
    audioCtx = null;
    analizador = null;
    J.nucleo.usarMicrofono(null);
  }
  function volumen() {
    if (!analizador) return 0;
    var d = new Uint8Array(analizador.fftSize);
    analizador.getByteTimeDomainData(d);
    var s = 0;
    for (var i = 0; i < d.length; i++) { var x = (d[i] - 128) / 128; s += x * x; }
    return Math.sqrt(s / d.length);
  }

  function motor() {
    var m = J.datos.ajustes.motorVoz || "auto";
    var groq = J.ia.config("groq");
    var hayGroq = !!(groq.clave);
    if (m === "whisper") return hayGroq ? "whisper" : (Reconocimiento ? "navegador" : null);
    if (m === "navegador") return Reconocimiento ? "navegador" : (hayGroq ? "whisper" : null);
    return hayGroq ? "whisper" : (Reconocimiento ? "navegador" : null);
  }

  function empezar() {
    escuchando = true;
    document.body.classList.add("escuchando");
    J.nucleo.estado("escuchando");
  }
  function terminar() {
    escuchando = false;
    cancelarEscucha = null;
    document.body.classList.remove("escuchando");
    cerrarMicrofono();
    if (J.nucleo.actual() === "escuchando") J.nucleo.estado("espera");
  }

  /* --- Motor 1: dictado del navegador (texto en directo) --- */
  function escucharNavegador(op) {
    var rec = new Reconocimiento();
    rec.lang = "es-ES";
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    var definitivo = "", parcial = "", silencio = null, terminado = false;

    function cerrar() {
      if (terminado) return;
      terminado = true;
      try { rec.stop(); } catch (e) {}
    }
    function reiniciarSilencio() {
      clearTimeout(silencio);
      // 1,6 s sin hablar después de haber dicho algo = fin de la frase
      silencio = setTimeout(cerrar, (definitivo + parcial).trim() ? 1600 : 8000);
    }
    rec.onresult = function (e) {
      parcial = "";
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) definitivo += e.results[i][0].transcript + " ";
        else parcial += e.results[i][0].transcript;
      }
      op.alParcial && op.alParcial((definitivo + parcial).trim());
      reiniciarSilencio();
    };
    rec.onerror = function (e) {
      var msj = {
        "not-allowed": "El micrófono está bloqueado. Pulsa el candado/icono de la barra o ve a Ajustes de Windows → Privacidad → Micrófono y permite el acceso.",
        "service-not-allowed": "El dictado del navegador no está disponible aquí. Activa Whisper: pon una clave gratis de Groq en Ajustes → Cerebros.",
        "network": "El dictado del navegador necesita internet. Revisa la conexión o usa Whisper (clave gratis de Groq).",
        "audio-capture": "No encuentro ningún micrófono. Comprueba que está conectado y elegido en Windows.",
        "language-not-supported": "El dictado del navegador no admite español aquí. Usa Whisper (clave gratis de Groq).",
      }[e.error];
      if (msj) op.alError && op.alError(msj);
    };
    rec.onend = function () {
      clearTimeout(silencio);
      terminar();
      var texto = (definitivo + parcial).trim();
      if (texto) op.alFinal && op.alFinal(texto);
      else op.alVacio && op.alVacio();
    };
    cancelarEscucha = cerrar;
    rec.start();
    empezar();
    reiniciarSilencio();
    // El medidor visual se abre después, para no competir con el dictado
    setTimeout(function () { if (escuchando) abrirMicrofono().catch(function () {}); }, 400);
  }

  /* --- Motor 2: Whisper de Groq (graba y transcribe) --- */
  async function escucharWhisper(op) {
    await abrirMicrofono();
    var tipo = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find(function (t) {
      return window.MediaRecorder && MediaRecorder.isTypeSupported(t);
    });
    var grabador = new MediaRecorder(flujoMic, tipo ? { mimeType: tipo } : undefined);
    var trozos = [], hablado = false, ultimaVoz = Date.now(), inicio = Date.now(), cancelado = false;
    grabador.ondataavailable = function (e) { if (e.data.size) trozos.push(e.data); };

    var umbral = 0.035;
    var vigilancia = setInterval(function () {
      var v = volumen();
      var ahora = Date.now();
      if (v > umbral) { ultimaVoz = ahora; if (!hablado) { hablado = true; op.alParcial && op.alParcial("…"); } }
      if (hablado && ahora - ultimaVoz > 1300) fin();          // terminaste de hablar
      else if (!hablado && ahora - inicio > 8000) fin();       // no has dicho nada
      else if (ahora - inicio > 45000) fin();                  // máximo 45 s
    }, 80);

    function fin() { clearInterval(vigilancia); if (grabador.state !== "inactive") grabador.stop(); }
    cancelarEscucha = function () { cancelado = true; fin(); };

    grabador.onstop = async function () {
      terminar();
      if (cancelado) return;
      if (!hablado || !trozos.length) { op.alVacio && op.alVacio(); return; }
      J.nucleo.estado("pensando");
      op.alParcial && op.alParcial("Transcribiendo…");
      try {
        var audio = new Blob(trozos, { type: grabador.mimeType || "audio/webm" });
        var texto = await transcribir(audio);
        if (J.nucleo.actual() === "pensando") J.nucleo.estado("espera");
        if (texto) op.alFinal && op.alFinal(texto);
        else op.alVacio && op.alVacio();
      } catch (e) {
        if (J.nucleo.actual() === "pensando") J.nucleo.estado("espera");
        op.alError && op.alError("Whisper: " + e.message);
      }
    };
    grabador.start(250);
    empezar();
  }

  async function transcribir(audio) {
    var clave = J.ia.config("groq").clave;
    var ext = /mp4/.test(audio.type) ? "m4a" : /ogg/.test(audio.type) ? "ogg" : "webm";
    var form = new FormData();
    form.append("file", audio, "voz." + ext);
    form.append("model", "whisper-large-v3-turbo");
    form.append("language", "es");
    form.append("response_format", "json");
    var r = await J.ia.pedirRed(J.ia.PROVEEDORES.groq.url + "/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: "Bearer " + clave },
      body: form,
    });
    if (!r.ok) throw new Error(r.status === 401 ? "clave de Groq no válida" : r.status === 429 ? "cupo gratis agotado, prueba en un rato" : "error " + r.status);
    var j = await r.json();
    var t = (j.text || "").trim();
    // Whisper a veces «oye» estas frases en el silencio: se descartan
    if (/^(gracias( por ver(lo)?)?|subt[ií]tulos.*|\.+)\.?$/i.test(t)) return "";
    return t;
  }

  /**
   * Escucha una frase. op: { alParcial(texto), alFinal(texto), alError(msj), alVacio() }
   */
  function escuchar(op) {
    op = op || {};
    if (escuchando) { parar(); return; }
    callar();
    var m = motor();
    if (!m) { op.alError && op.alError("Este navegador no puede escuchar. Abre Jarvis desde su icono (Edge) o pon una clave gratis de Groq para usar Whisper."); return; }
    var inicio = m === "whisper" ? escucharWhisper(op) : Promise.resolve().then(function () { escucharNavegador(op); });
    Promise.resolve(inicio).catch(function (e) {
      terminar();
      var msj = /Permission|NotAllowed|denied/i.test(e.name + e.message)
        ? "No tengo permiso para el micrófono. Permítelo cuando Jarvis lo pida (o en Configuración de Windows → Privacidad → Micrófono)."
        : /NotFound|device/i.test(e.name + e.message) ? "No encuentro ningún micrófono conectado." : "No pude usar el micrófono: " + e.message;
      op.alError && op.alError(msj);
    });
  }

  function parar() { if (cancelarEscucha) cancelarEscucha(); }

  if ("speechSynthesis" in window) cargarVoces();

  return {
    hablar: hablar,
    callar: callar,
    escuchar: escuchar,
    parar: parar,
    listaVoces: listaVoces,
    vocesEleven: vocesEleven,
    eleven: eleven,
    VOZ_DEFECTO: VOZ_DEFECTO,
    motor: motor,
    disponible: !!Reconocimiento,
    escuchando: function () { return escuchando; },
    limpiar: limpiar,
  };
})();
