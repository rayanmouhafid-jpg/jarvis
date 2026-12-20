/* ============================================================================
   CEREBRO HOLOGRÁFICO 3D DE JARVIS (canvas 2D con proyección en perspectiva)
   ~2.400 puntos de luz sobre la superficie de dos hemisferios con pliegues,
   conexiones neuronales y sinapsis. Gira despacio en el espacio.
   - En espera:   rojo, respiración lenta.
   - Escuchando:  VERDE; ondas que recorren el cerebro al ritmo de tu voz.
   - Pensando:    ámbar; sinapsis rápidas por todas partes.
   - Hablando:    los hemisferios SE SEPARAN siguiendo el volumen real de la voz
                  y entre ellos aparece la columna de energía.
   Se mantiene el nombre J.nucleo para el resto de la app.
   ============================================================================ */
window.J = window.J || {};

J.nucleo = (function () {
  var escenas = [];
  var estado = "espera";
  var nivel = 0, objetivo = 0, apertura = 0, t = 0;
  var analizadorMic = null, datosMic = null, analizadorVoz = null, datosVoz = null;
  var color = [255, 42, 61];
  var COLORES = {
    espera: [255, 45, 65],
    escuchando: [40, 255, 140],
    pensando: [255, 165, 55],
    hablando: [255, 55, 75],
  };
  var reducido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Modelo 3D (se genera una vez) ---------- */
  var PUNTOS = [], ENLACES = [];
  (function generar() {
    var semilla = 11;
    function rnd() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
    function gauss() { return Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()); }
    [-1, 1].forEach(function (lado) {
      // Hemisferio cerebral (proporciones reales: largo 1 · ancho 0,84 · alto 0,58)
      for (var i = 0; i < 1600; i++) {
        var dx = gauss(), dy = gauss(), dz = gauss();
        var m = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        dx = Math.abs(dx / m); dy /= m; dz /= m;
        var a = Math.atan2(dy, dx), b = Math.asin(Math.max(-1, Math.min(1, dz)));
        var surco = Math.sin(a * 12 + b * 7) * Math.sin(b * 15 - a * 5) * 0.6 + Math.sin(a * 25 + b * 19) * 0.4;
        var pliegue = 1 + 0.06 * surco;
        var frente = (dy + 1) / 2;                       // 0 = nuca, 1 = frente
        var anchura = 0.78 + 0.22 * Math.sin(Math.PI * (0.25 + frente * 0.6)); // más ancho detrás del centro
        var x = lado * (0.03 + dx * 0.5 * anchura * pliegue);
        var y = dy * 0.62 * pliegue;
        var z = (dz < 0 ? dz * 0.2 : dz * 0.36) * pliegue;
        // lóbulo temporal: cuelga a los lados, en la parte media-delantera
        if (dz < 0 && dx > 0.45 && dy > -0.25 && dy < 0.45) z -= 0.07 * dx;
        // la frente baja un poco
        if (dy > 0.7) z *= 0.9;
        PUNTOS.push({ x: x, y: y, z: z, lado: lado, fase: rnd() * 6.28, brillo: 0, tam: 0.6 + rnd() * 0.9, surco: surco });
      }
      // Cerebelo (atrás y abajo)
      for (var c2 = 0; c2 < 170; c2++) {
        var ex = gauss(), ey = gauss(), ez = gauss();
        var em = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
        ex = Math.abs(ex / em); ey /= em; ez /= em;
        var rayas = 1 + 0.05 * Math.sin(ez * 30);
        PUNTOS.push({ x: lado * (0.02 + ex * 0.2 * rayas), y: -0.5 + ey * 0.13, z: -0.17 + ez * 0.1 * rayas, lado: lado, fase: rnd() * 6.28, brillo: 0, tam: 0.5 + rnd() * 0.6, surco: Math.sin(ez * 30) });
      }
    });
    // Tronco del encéfalo
    for (var tr = 0; tr < 60; tr++) {
      var ang = rnd() * 6.28, hh = rnd();
      PUNTOS.push({ x: Math.cos(ang) * 0.045, y: -0.2 - hh * 0.06 + Math.sin(ang) * 0.04, z: -0.12 - hh * 0.26, lado: rnd() < 0.5 ? -1 : 1, fase: rnd() * 6.28, brillo: 0, tam: 0.5, surco: 0 });
    }
    // Conexiones: algunos puntos se unen a sus 2 vecinos más cercanos
    for (var k = 0; k < 520; k++) {
      var i = Math.floor(rnd() * PUNTOS.length), p = PUNTOS[i], mejores = [];
      for (var j = 0; j < PUNTOS.length; j += 3) {
        var q = PUNTOS[j];
        if (q === p || q.lado !== p.lado) continue;
        var d = (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z);
        if (d < 0.012) mejores.push([d, j]);
      }
      mejores.sort(function (u, v) { return u[0] - v[0]; }).slice(0, 2).forEach(function (m) { ENLACES.push([i, m[1]]); });
    }
  })();

  function registrar(canvas) {
    var ctx = canvas.getContext("2d");
    var e = { canvas: canvas, ctx: ctx, w: 0, h: 0, proy: new Float32Array(PUNTOS.length * 3) };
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

  function actualizar() {
    var meta = COLORES[estado] || COLORES.espera;
    for (var i = 0; i < 3; i++) color[i] += (meta[i] - color[i]) * 0.07;

    if (estado === "escuchando") {
      objetivo = analizadorMic ? Math.min(1, nivelDe(analizadorMic, datosMic) / 50) : 0.25 + Math.abs(Math.sin(t * 3)) * 0.2;
    } else if (estado === "hablando") {
      var real = analizadorVoz ? nivelDe(analizadorVoz, datosVoz) : 0;
      objetivo = real > 2 ? Math.min(1, real / 70) : Math.max(objetivo * 0.92, 0.3 + Math.abs(Math.sin(t * 8.7) * Math.sin(t * 2.9)) * 0.5);
    } else if (estado === "pensando") {
      objetivo = 0.4 + Math.sin(t * 5) * 0.1;
    } else {
      objetivo = 0.1 + Math.sin(t * 1.1) * 0.05;
    }
    nivel += (objetivo - nivel) * 0.22;
    var metaApertura = estado === "hablando" ? 0.35 + nivel * 0.65 : 0;
    apertura += (metaApertura - apertura) * 0.1;

    // Sinapsis aleatorias
    var tasa = estado === "pensando" ? 26 : estado === "hablando" ? 6 + nivel * 18 : estado === "escuchando" ? 4 + nivel * 20 : 2;
    for (var s = 0; s < tasa; s++) PUNTOS[Math.floor(Math.random() * PUNTOS.length)].brillo = 1;
  }

  function dibujar(e) {
    var ctx = e.ctx, w = e.w, h = e.h;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    var cx = w / 2, cy = h / 2;
    var escala = Math.min(w * 0.66, h * 0.98) * (1 - apertura * 0.24);
    var c = color;

    // Halo de fondo
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, escala * 0.8);
    g.addColorStop(0, rgba(c, 0.13 + nivel * 0.18));
    g.addColorStop(0.6, rgba(c, 0.03));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Plataforma holográfica bajo el cerebro
    ctx.save();
    ctx.translate(cx, cy + escala * 0.34);
    ctx.scale(1, 0.22);
    for (var r = 0; r < 4; r++) {
      ctx.strokeStyle = rgba(c, 0.32 - r * 0.07);
      ctx.lineWidth = r === 0 ? 2 : 1;
      ctx.beginPath();
      var rad = escala * (0.32 + r * 0.1);
      ctx.arc(0, 0, rad, t * (0.4 - r * 0.08), t * (0.4 - r * 0.08) + Math.PI * (r % 2 ? 1.3 : 1.85));
      ctx.stroke();
    }
    ctx.restore();
    var gp = ctx.createLinearGradient(0, cy + escala * 0.34, 0, cy - escala * 0.1);
    gp.addColorStop(0, rgba(c, 0.06));
    gp.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = gp;
    ctx.beginPath();
    ctx.moveTo(cx - escala * 0.3, cy + escala * 0.34);
    ctx.lineTo(cx + escala * 0.3, cy + escala * 0.34);
    ctx.lineTo(cx + escala * 0.45, cy - escala * 0.1);
    ctx.lineTo(cx - escala * 0.45, cy - escala * 0.1);
    ctx.fill();

    // Rotación lenta del cerebro
    // Vista de perfil en tres cuartos; al hablar se gira hacia ti para abrirse
    var giroBase = 1.12 + (0.12 - 1.12) * Math.min(1, apertura * 1.4);
    var giro = giroBase + Math.sin(t * 0.2) * 0.3 + (estado === "pensando" ? Math.sin(t * 1.3) * 0.08 : 0);
    var inclinacion = -0.42 - apertura * 0.25 + Math.sin(t * 0.31) * 0.04;
    var cg = Math.cos(giro), sg = Math.sin(giro), ci = Math.cos(inclinacion), si = Math.sin(inclinacion);
    var separacion = apertura * 0.3;
    var onda = estado === "escuchando" ? nivel : 0;
    var respira = 1 + Math.sin(t * 1.4) * 0.01 + nivel * 0.025;
    var P = e.proy;

    for (var i = 0; i < PUNTOS.length; i++) {
      var p = PUNTOS[i];
      var x = p.x * respira + p.lado * separacion, y = p.y * respira, z = p.z * respira;
      // al escuchar, ondas concéntricas recorren el cerebro
      if (onda) {
        var dist = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z);
        var k = 1 + onda * 0.06 * Math.sin(dist * 22 - t * 9);
        x *= k; y *= k; z *= k;
      }
      // al hablar, los hemisferios se abren también en ángulo
      if (apertura > 0.01) {
        var ang = p.lado * apertura * 0.25, ca = Math.cos(ang), sa = Math.sin(ang);
        var xr = x * ca - z * sa; z = x * sa + z * ca; x = xr;
      }
      // girar (eje vertical) y luego inclinar hacia la cámara
      var x1 = x * cg + y * sg, y1 = -x * sg + y * cg;
      var y2 = y1 * ci - z * si, z2 = y1 * si + z * ci;
      var f = 2.4 / (2.4 + y2);
      P[i * 3] = cx + x1 * escala * f;
      P[i * 3 + 1] = cy - escala * 0.02 - z2 * escala * f;
      P[i * 3 + 2] = y2;
    }

    ctx.globalCompositeOperation = "lighter";

    // Conexiones neuronales
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = rgba(c, 0.13 + nivel * 0.15);
    ctx.beginPath();
    for (var n = 0; n < ENLACES.length; n++) {
      var a1 = ENLACES[n][0] * 3, b1 = ENLACES[n][1] * 3;
      ctx.moveTo(P[a1], P[a1 + 1]);
      ctx.lineTo(P[b1], P[b1 + 1]);
    }
    ctx.stroke();

    // Puntos (más grandes y brillantes cuanto más cerca de la cámara)
    for (var q = 0; q < PUNTOS.length; q++) {
      var pt = PUNTOS[q];
      pt.brillo *= 0.9;
      var prof = P[q * 3 + 2];
      var cerca = Math.max(0, Math.min(1, 0.55 - prof * 0.9));
      var cresta = 0.55 + 0.45 * Math.max(-1, Math.min(1, pt.surco));   // las crestas de los pliegues brillan más
      var alfa = (0.16 + cerca * 0.6) * cresta * (0.78 + 0.22 * Math.sin(t * 2 + pt.fase)) + pt.brillo * 0.8;
      var tam = (0.8 + cerca * 1.6) * pt.tam + pt.brillo * 1.8;
      if (pt.brillo > 0.35) {
        ctx.fillStyle = "rgba(255,255,255," + Math.min(1, pt.brillo) * 0.9 + ")";
        ctx.beginPath(); ctx.arc(P[q * 3], P[q * 3 + 1], tam * 0.75, 0, 6.283); ctx.fill();
      }
      ctx.fillStyle = rgba(c, Math.min(1, alfa));
      ctx.fillRect(P[q * 3] - tam / 2, P[q * 3 + 1] - tam / 2, tam, tam);
    }

    // Columna de energía entre los hemisferios al hablar
    if (apertura > 0.03) {
      var alto = escala * 0.42;
      var ancho = escala * separacion * 0.9;
      var gc = ctx.createRadialGradient(cx, cy, 0, cx, cy, alto * 0.6);
      gc.addColorStop(0, "rgba(255,255,255," + 0.35 * apertura + ")");
      gc.addColorStop(0.2, rgba(c, 0.3 * apertura));
      gc.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = gc;
      ctx.fillRect(cx - alto * 0.6, cy - alto * 0.6, alto * 1.2, alto * 1.2);
      var barras = 30;
      ctx.lineCap = "round";
      for (var bI = 0; bI < barras; bI++) {
        var yy = cy - alto / 2 + (bI + 0.5) * (alto / barras);
        var env = 1 - Math.abs(bI - barras / 2 + 0.5) / (barras / 2);
        var ruido = Math.abs(Math.sin(bI * 0.8 + t * 12) * Math.cos(bI * 0.33 - t * 7));
        var largo = ancho * env * (0.3 + ruido * 0.9) * (0.4 + nivel);
        ctx.strokeStyle = rgba(c, (0.4 + ruido * 0.6) * apertura);
        ctx.lineWidth = Math.max(1.5, escala * 0.007);
        ctx.beginPath();
        ctx.moveTo(cx - largo, yy);
        ctx.lineTo(cx + largo, yy);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "source-over";

    // Anillos HUD alrededor
    ctx.save();
    ctx.translate(cx, cy);
    var R = Math.min(escala * 0.6, h * 0.46);
    ctx.strokeStyle = rgba(c, 0.25);
    ctx.lineWidth = 1;
    for (var m = 0; m < 72; m++) {
      var am = m / 72 * Math.PI * 2 + t * 0.05;
      var l = m % 6 === 0 ? 10 : 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(am) * R, Math.sin(am) * R);
      ctx.lineTo(Math.cos(am) * (R - l), Math.sin(am) * (R - l));
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(c, 0.55);
    ctx.beginPath(); ctx.arc(0, 0, R + 8, -t * 0.3, -t * 0.3 + 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R + 8, -t * 0.3 + Math.PI, -t * 0.3 + Math.PI + 0.5); ctx.stroke();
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
    pulso: function (x) {
      objetivo = Math.min(1, Math.max(objetivo, x || 0.8));
      for (var i = 0; i < 12; i++) PUNTOS[Math.floor(Math.random() * PUNTOS.length)].brillo = 1;
    },
    usarMicrofono: function (an) { analizadorMic = an; datosMic = an ? new Uint8Array(an.frequencyBinCount) : null; },
    usarSalida: function (an) { analizadorVoz = an; datosVoz = an ? new Uint8Array(an.frequencyBinCount) : null; },
  };
})();
