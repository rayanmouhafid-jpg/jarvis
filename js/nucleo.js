/* ============================================================================
   NÚCLEO «SIMBIONTE» DE JARVIS (canvas)
   Miles de micropartículas que forman una masa orgánica viva, con tentáculos,
   al estilo del simbionte de Venom. El color sigue al tema elegido.
   - En espera:   respira despacio; tentáculos cortos que van y vienen.
   - Escuchando:  VERDE; se recoge y tiembla con tu voz.
   - Pensando:    las partículas giran en remolino.
   - Hablando:    saca tentáculos y púas al ritmo del volumen real de la voz.
   Se mantiene el nombre J.nucleo para el resto de la app.
   ============================================================================ */
window.J = window.J || {};

J.nucleo = (function () {
  var escenas = [];
  var estado = "espera";
  var nivel = 0, objetivo = 0, t = 0, giro = 0;
  var analizadorMic = null, datosMic = null, analizadorVoz = null, datosVoz = null;
  var colorTema = [255, 42, 61];
  var color = [255, 42, 61];
  var VERDE = [40, 255, 140];
  var reducido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Partículas (coordenadas relativas al radio del núcleo) ---------- */
  var N_MASA = 2600, N_TENTACULO = 1400, N_TENTACULOS = 8;
  var particulas = [];
  var tentaculos = [];
  (function crear() {
    var s = 7;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    for (var i = 0; i < N_MASA; i++) {
      // más densidad cerca del borde: parece una membrana líquida
      var r = Math.pow(rnd(), 0.35);
      particulas.push({ tipo: 0, a: rnd() * 6.2832, r: r, x: 0, y: 0, fase: rnd() * 6.28, tam: 0.6 + rnd() * 1.1, vel: 0.5 + rnd() });
    }
    for (var k = 0; k < N_TENTACULOS; k++) {
      tentaculos.push({ ang: (k / N_TENTACULOS) * 6.2832 + rnd() * 0.5, fase: rnd() * 6.28, largo: 0, ritmo: 0.6 + rnd() * 0.8 });
    }
    for (var j = 0; j < N_TENTACULO; j++) {
      particulas.push({ tipo: 1, tent: j % N_TENTACULOS, s: Math.pow(rnd(), 1.6), lado: rnd() * 2 - 1, x: 0, y: 0, fase: rnd() * 6.28, tam: 0.5 + rnd() * 0.9, vel: 0.5 + rnd() });
    }
  })();

  function registrar(canvas) {
    var ctx = canvas.getContext("2d");
    var e = { canvas: canvas, ctx: ctx, w: 0, h: 0, listo: false };
    function medir() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var r = canvas.getBoundingClientRect();
      e.w = r.width; e.h = r.height;
      canvas.width = Math.max(1, r.width * dpr);
      canvas.height = Math.max(1, r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    medir();
    if (window.ResizeObserver) new ResizeObserver(medir).observe(canvas);
    escenas.push(e);
  }

  function rgba(c, a) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + a + ")"; }
  function nivelDe(an, datos) {
    an.getByteFrequencyData(datos);
    var s = 0;
    for (var k = 0; k < datos.length; k++) s += datos[k];
    return s / datos.length;
  }

  /* Radio de la membrana en un ángulo: ondulada, con púas al hablar */
  function membrana(a) {
    var r = 1 +
      0.07 * Math.sin(a * 3 + t * 0.9) +
      0.05 * Math.sin(a * 5 - t * 1.3 + 1.7) +
      0.03 * Math.sin(a * 9 + t * 2.1);
    if (estado === "hablando") r += nivel * 0.32 * Math.pow(Math.max(0, Math.sin(a * 7 + t * 5)), 6);
    if (estado === "escuchando") r *= 0.88 + 0.06 * Math.sin(t * 14 + a * 4) * nivel;
    if (estado === "pensando") r += 0.05 * Math.sin(a * 4 - t * 6);
    return r * (1 + nivel * 0.12);
  }

  function actualizar() {
    var meta = estado === "escuchando" ? VERDE : colorTema;
    for (var i = 0; i < 3; i++) color[i] += (meta[i] - color[i]) * 0.07;

    if (estado === "escuchando") {
      objetivo = analizadorMic ? Math.min(1, nivelDe(analizadorMic, datosMic) / 45) : 0.3 + Math.abs(Math.sin(t * 3)) * 0.2;
    } else if (estado === "hablando") {
      var real = analizadorVoz ? nivelDe(analizadorVoz, datosVoz) : 0;
      objetivo = real > 2 ? Math.min(1, real / 60) : Math.max(objetivo * 0.9, 0.3 + Math.abs(Math.sin(t * 8.7) * Math.sin(t * 2.9)) * 0.55);
    } else if (estado === "pensando") {
      objetivo = 0.45 + Math.sin(t * 5) * 0.1;
    } else {
      objetivo = 0.08 + Math.sin(t * 1.1) * 0.05;
    }
    nivel += (objetivo - nivel) * 0.2;
    giro += estado === "pensando" ? 0.045 : 0.004;

    // Longitud de cada tentáculo
    tentaculos.forEach(function (tc) {
      var base = estado === "hablando" ? 0.55 + nivel * 1.1 :
                 estado === "pensando" ? 0.45 :
                 estado === "escuchando" ? 0.12 : 0.3 + 0.25 * Math.max(0, Math.sin(t * 0.5 * tc.ritmo + tc.fase));
      tc.largo += (base * (0.7 + 0.3 * Math.sin(t * tc.ritmo + tc.fase)) - tc.largo) * 0.06;
      tc.ang += (estado === "pensando" ? 0.02 : 0.002) * tc.ritmo;
    });
  }

  function dibujar(e) {
    var ctx = e.ctx, w = e.w, h = e.h;
    if (!w || !h) return;
    var cx = w / 2, cy = h / 2;
    var R = Math.min(w, h) * 0.17;          // radio del núcleo (más pequeño que el cerebro)
    var c = color;
    ctx.clearRect(0, 0, w, h);

    // Halo suave
    var g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 3.2);
    g.addColorStop(0, rgba(c, 0.16 + nivel * 0.2));
    g.addColorStop(0.5, rgba(c, 0.04));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Interior oscuro (profundidad de la masa)
    var gi = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.05);
    gi.addColorStop(0, "rgba(0,0,0,0.75)");
    gi.addColorStop(0.7, "rgba(0,0,0,0.35)");
    gi.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gi;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.05, 0, 6.2832); ctx.fill();

    ctx.globalCompositeOperation = "lighter";
    var suavidad = estado === "escuchando" ? 0.3 : 0.16;

    for (var i = 0; i < particulas.length; i++) {
      var p = particulas[i], tx, ty, brillo;
      if (p.tipo === 0) {
        var a = p.a + giro * (1.6 - p.r) + Math.sin(t * 0.3 * p.vel + p.fase) * 0.05;
        var rr = p.r * membrana(a) * R;
        // temblor al escuchar
        if (estado === "escuchando") rr += Math.sin(t * 22 * p.vel + p.fase) * nivel * R * 0.05;
        tx = cx + Math.cos(a) * rr;
        ty = cy + Math.sin(a) * rr;
        brillo = 0.18 + p.r * 0.55;
      } else {
        var tc = tentaculos[p.tent];
        var base = membrana(tc.ang) * R;
        var largo = tc.largo * R * 1.9;
        var s = p.s;
        // el tentáculo serpentea y se estrecha hacia la punta
        var ondula = Math.sin(s * 5 - t * 2.2 * tc.ritmo + tc.fase) * R * 0.28 * s;
        var ancho = (1 - s) * R * 0.11 + R * 0.01;
        var dx = Math.cos(tc.ang), dy = Math.sin(tc.ang);
        var dist = base * 0.9 + s * largo;
        tx = cx + dx * dist - dy * (ondula + p.lado * ancho);
        ty = cy + dy * dist + dx * (ondula + p.lado * ancho);
        brillo = (0.25 + (1 - s) * 0.6) * Math.min(1, tc.largo * 3);
      }
      // movimiento líquido: cada partícula persigue su sitio con algo de retraso
      if (!p.x && !p.y) { p.x = tx; p.y = ty; }
      p.x += (tx - p.x) * suavidad * p.vel;
      p.y += (ty - p.y) * suavidad * p.vel;
      var parpadeo = 0.7 + 0.3 * Math.sin(t * 3 * p.vel + p.fase);
      var alfa = Math.min(1, brillo * parpadeo * (0.75 + nivel * 0.6));
      var tam = p.tam * (0.9 + nivel * 0.5);
      ctx.fillStyle = rgba(c, alfa);
      ctx.fillRect(p.x - tam / 2, p.y - tam / 2, tam, tam);
    }

    // Chispas blancas sueltas
    var chispas = estado === "pensando" ? 26 : estado === "hablando" ? 10 + nivel * 24 : 5;
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (var k = 0; k < chispas; k++) {
      var q = particulas[(Math.random() * particulas.length) | 0];
      ctx.fillRect(q.x - 1, q.y - 1, 2, 2);
    }
    ctx.globalCompositeOperation = "source-over";

    // Anillo HUD fino alrededor
    ctx.save();
    ctx.translate(cx, cy);
    var Ra = Math.min(R * 2.9, Math.min(w, h) * 0.47);
    ctx.strokeStyle = rgba(c, 0.22);
    ctx.lineWidth = 1;
    for (var m = 0; m < 90; m++) {
      var am = m / 90 * 6.2832 + t * 0.04;
      var l = m % 9 === 0 ? 8 : 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(am) * Ra, Math.sin(am) * Ra);
      ctx.lineTo(Math.cos(am) * (Ra - l), Math.sin(am) * (Ra - l));
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(c, 0.5);
    ctx.beginPath(); ctx.arc(0, 0, Ra + 7, -t * 0.25, -t * 0.25 + 0.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, Ra + 7, -t * 0.25 + 3.14, -t * 0.25 + 3.6); ctx.stroke();
    ctx.restore();
  }

  function bucle() {
    t += 0.016;
    actualizar();
    escenas.forEach(dibujar);
    requestAnimationFrame(bucle);
  }

  function ponerEstado(e) {
    estado = e;
    document.body.setAttribute("data-estado-jarvis", e);
    var textos = { espera: "EN ESPERA", escuchando: "ESCUCHANDO", pensando: "PROCESANDO", hablando: "HABLANDO" };
    document.querySelectorAll("[data-estado-texto]").forEach(function (el) { el.textContent = textos[e] || e; });
  }

  return {
    iniciar: function () {
      document.querySelectorAll("canvas[data-nucleo]").forEach(registrar);
      ponerEstado("espera");
      if (reducido) { actualizar(); escenas.forEach(dibujar); }
      else requestAnimationFrame(bucle);
    },
    estado: ponerEstado,
    actual: function () { return estado; },
    pulso: function (x) { objetivo = Math.min(1, Math.max(objetivo, x || 0.8)); },
    color: function (rgb) { colorTema = rgb.slice(); },
    usarMicrofono: function (an) { analizadorMic = an; datosMic = an ? new Uint8Array(an.frequencyBinCount) : null; },
    usarSalida: function (an) { analizadorVoz = an; datosVoz = an ? new Uint8Array(an.frequencyBinCount) : null; },
  };
})();
