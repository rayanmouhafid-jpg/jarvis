/* ============================================================================
   PIZARRA: Jarvis como profesor. Cualquier pregunta se resuelve en una
   pizarra, paso a paso y con todos los desarrollos, mientras lo explica en voz.
   ============================================================================ */
window.J = window.J || {};

J.pizarra = (function () {
  var tablero, historialEl, entrada, controlador = null, actual = null;
  var colaVoz = Promise.resolve();

  var FORMATO =
    "Eres un profesor excelente que resuelve y explica en una PIZARRA. Tu alumno se llama " + "{NOMBRE}" + ".\n" +
    "Responde EXCLUSIVAMENTE con líneas que empiecen por una de estas etiquetas (una idea por línea, sin nada fuera de ellas):\n" +
    "TITULO: título corto del problema o tema\n" +
    "DATOS: un dato o algo que ya sabemos (repite la etiqueta para cada dato)\n" +
    "OBJETIVO: qué hay que averiguar o entender\n" +
    "IDEA: la estrategia o intuición, en una frase sencilla\n" +
    "PASO: explicación de un paso, como lo diría un profesor en clase\n" +
    "CALCULO: una operación o fórmula en una sola línea (usa ^ para potencias, sqrt() para raíces, * para multiplicar)\n" +
    "OJO: error típico o detalle importante\n" +
    "RESULTADO: la respuesta final\n" +
    "COMPRUEBA: cómo comprobar que está bien\n" +
    "RESUMEN: la idea clave para recordar\n" +
    "Reglas: muestra TODOS los desarrollos intermedios (no te saltes pasos), alterna PASO y CALCULO, usa ejemplos sencillos si es teoría, y escribe en español. Si la pregunta es teórica, usa PASO para cada parte de la explicación.";

  var ETIQUETAS = ["TITULO", "DATOS", "OBJETIVO", "IDEA", "PASO", "CALCULO", "OJO", "RESULTADO", "COMPRUEBA", "RESUMEN"];

  /* Pone bonitas las fórmulas: x^2 → x², sqrt(9) → √(9), * → · */
  function formula(t) {
    var s = J.esc(t);
    s = s.replace(/sqrt\(/gi, "√(").replace(/raiz\(/gi, "√(");
    s = s.replace(/\^\(([^)]+)\)/g, "<sup>$1</sup>").replace(/\^(-?[\w.]+)/g, "<sup>$1</sup>");
    s = s.replace(/\s\*\s|\*/g, " · ").replace(/-&gt;|=&gt;/g, "⇒").replace(/&lt;=/g, "≤").replace(/&gt;=/g, "≥").replace(/!=/g, "≠").replace(/\bpi\b/gi, "π");
    return s;
  }
  function textoRico(t) {
    return J.esc(t).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, '<span class="tiza-formula">$1</span>');
  }

  function parsear(linea) {
    var m = /^\s*[-*]?\s*\**\s*([A-ZÁÉÍÓÚ]+)\s*\**\s*:\s*(.*)$/.exec(linea);
    if (m) {
      var et = m[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (et === "CALCULOS" || et === "FORMULA") et = "CALCULO";
      if (ETIQUETAS.indexOf(et) !== -1) return { tipo: et, texto: m[2].trim() };
    }
    if (!linea.trim()) return null;
    return { tipo: "PASO", texto: linea.replace(/^[-*#\s]+/, "").trim() };
  }

  /* Estado del dibujo actual en la pizarra */
  function nuevoDibujo() { return { pasos: 0, datos: null }; }

  function anadir(el, dib, animar) {
    var e = el.tipo, t = el.texto, nodo;
    if (!t) return;
    if (e === "TITULO") {
      nodo = crear("h2", "tiza-titulo", textoRico(t));
    } else if (e === "DATOS") {
      if (!dib.datos) {
        dib.datos = crear("div", "tiza-caja tiza-datos", '<span class="tiza-etiqueta">Datos</span><ul></ul>');
        tablero.appendChild(dib.datos);
      }
      var li = crear("li", "", textoRico(t));
      dib.datos.querySelector("ul").appendChild(li);
      if (animar) escribirAnimado(li);
      return;
    } else if (e === "OBJETIVO") {
      nodo = crear("div", "tiza-objetivo", '<span class="tiza-etiqueta">¿Qué buscamos?</span> ' + textoRico(t));
    } else if (e === "IDEA") {
      nodo = crear("div", "tiza-idea", '<span class="tiza-bombilla">💡</span> ' + textoRico(t));
    } else if (e === "PASO") {
      dib.pasos++;
      nodo = crear("div", "tiza-paso", '<span class="tiza-num">' + dib.pasos + '</span><div>' + textoRico(t) + "</div>");
    } else if (e === "CALCULO") {
      nodo = crear("div", "tiza-calculo", formula(t));
    } else if (e === "OJO") {
      nodo = crear("div", "tiza-ojo", '<span class="tiza-etiqueta">¡Ojo!</span> ' + textoRico(t));
    } else if (e === "RESULTADO") {
      nodo = crear("div", "tiza-resultado", '<span class="tiza-etiqueta">Resultado</span><div>' + formula(t) + "</div>");
    } else if (e === "COMPRUEBA") {
      nodo = crear("div", "tiza-comprueba", "✓ " + formula(t));
    } else if (e === "RESUMEN") {
      nodo = crear("div", "tiza-resumen", '<span class="tiza-etiqueta">Para recordar</span> ' + textoRico(t));
    }
    if (!nodo) return;
    tablero.appendChild(nodo);
    if (animar) escribirAnimado(nodo);
    tablero.scrollTop = tablero.scrollHeight;
  }

  function crear(tag, clase, html) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    n.innerHTML = html;
    return n;
  }

  /* Efecto de escribir con tiza (revela de izquierda a derecha) */
  function escribirAnimado(nodo) {
    nodo.classList.add("tiza-escribiendo");
    var largo = Math.min(1600, 250 + nodo.textContent.length * 18);
    nodo.style.setProperty("--duracion", largo + "ms");
    setTimeout(function () { nodo.classList.remove("tiza-escribiendo"); }, largo + 50);
  }

  function narrar(el) {
    if (!J.datos.ajustes.voz) return;
    if (["TITULO", "IDEA", "PASO", "OJO", "RESULTADO", "RESUMEN", "OBJETIVO"].indexOf(el.tipo) === -1) return;
    var prefijo = el.tipo === "RESULTADO" ? "Resultado: " : el.tipo === "OJO" ? "Ojo: " : el.tipo === "RESUMEN" ? "Para recordar: " : "";
    colaVoz = colaVoz.then(function () { return controlador || actual ? J.voz.hablar(prefijo + el.texto.replace(/\^/g, " elevado a ")) : null; });
  }

  function pintarDesdeTexto(contenido, animar) {
    tablero.innerHTML = "";
    var dib = nuevoDibujo();
    contenido.split("\n").forEach(function (l) { var el = parsear(l); if (el) anadir(el, dib, animar); });
    tablero.scrollTop = 0;
  }

  async function resolver(pregunta, seguimiento) {
    pregunta = (pregunta || "").trim();
    if (!pregunta || controlador) return;
    entrada.value = "";
    J.voz.callar();
    colaVoz = Promise.resolve();

    var previo = seguimiento && actual ? actual : null;
    var mensajes = [
      { role: "system", content: FORMATO.replace("{NOMBRE}", J.datos.ajustes.nombre || "el alumno") + "\n\n" + J.memoria.contexto(pregunta, { personal: J.intencion(pregunta).personal }) },
    ];
    if (previo) {
      mensajes.push({ role: "user", content: previo.pregunta });
      mensajes.push({ role: "assistant", content: previo.contenido });
      mensajes.push({ role: "user", content: pregunta + "\n(Vuelve a explicarlo en la pizarra, con el mismo formato de etiquetas, centrándote en esta duda.)" });
    } else {
      mensajes.push({ role: "user", content: pregunta });
    }

    tablero.innerHTML = '<div class="tiza-pregunta">' + J.esc(pregunta) + "</div>";
    var dib = nuevoDibujo(), procesadas = 0, total = "";
    controlador = new AbortController();
    J.nucleo.estado("pensando");
    document.body.classList.add("pensando-ia");
    actual = null;

    function procesar(final) {
      var lineas = total.split("\n");
      var completas = final ? lineas.length : lineas.length - 1;
      for (; procesadas < completas; procesadas++) {
        var el = parsear(lineas[procesadas]);
        if (el) { anadir(el, dib, true); narrar(el); }
      }
    }

    try {
      total = await J.ia.conversar(mensajes, {
        senal: controlador.signal,
        alTrozo: function (t) { total = t; procesar(false); J.nucleo.pulso(0.4); },
      });
      procesar(true);
      var registro = { id: J.uid(), pregunta: pregunta, contenido: total, fecha: Date.now() };
      J.datos.pizarras.push(registro);
      if (J.datos.pizarras.length > 200) J.datos.pizarras.shift();
      J.guardar();
      J.memoria.guardarPizarra(registro);
      actual = registro;
      pintarHistorial();
    } catch (e) {
      if (e.name !== "AbortError") tablero.insertAdjacentHTML("beforeend", '<div class="tiza-ojo"><span class="tiza-etiqueta">Error</span> ' + J.esc(e.message) + "</div>");
    } finally {
      controlador = null;
      document.body.classList.remove("pensando-ia");
      if (J.nucleo.actual() === "pensando") J.nucleo.estado("espera");
    }
  }

  function pintarHistorial() {
    var lista = J.datos.pizarras.slice().reverse().slice(0, 40);
    historialEl.innerHTML = lista.length
      ? lista.map(function (p) {
          var d = new Date(p.fecha);
          return '<li><button data-pizarra="' + p.id + '" class="' + (actual && actual.id === p.id ? "activo" : "") + '"><span>' +
            d.getDate() + "/" + (d.getMonth() + 1) + "</span>" + J.esc(p.pregunta.slice(0, 70)) + "</button></li>";
        }).join("")
      : '<li class="lista-vacia">Aquí aparecerán tus pizarras anteriores.</li>';
  }

  function iniciar() {
    tablero = document.getElementById("pizarra-tablero");
    historialEl = document.getElementById("pizarra-historial");
    entrada = document.getElementById("pizarra-texto");
    J.autoAltura(entrada);

    document.getElementById("pizarra-form").addEventListener("submit", function (e) {
      e.preventDefault();
      resolver(entrada.value, document.getElementById("pizarra-seguimiento").checked);
    });
    entrada.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); resolver(entrada.value, document.getElementById("pizarra-seguimiento").checked); }
    });
    document.getElementById("pizarra-voz").addEventListener("click", function () {
      J.voz.escuchar({ alParcial: function (t) { entrada.value = t; }, alFinal: function (t) { resolver(t, document.getElementById("pizarra-seguimiento").checked); }, alError: function (m) { J.aviso(m, true); }, alVacio: function () { J.aviso("No te he oído."); } });
    });
    document.getElementById("pizarra-parar").addEventListener("click", function () {
      if (controlador) controlador.abort();
      actual = actual || null;
      J.voz.callar();
    });
    document.getElementById("pizarra-borrar").addEventListener("click", function () {
      J.voz.callar();
      actual = null;
      tablero.innerHTML = "";
      mostrarVacia();
      pintarHistorial();
    });
    document.querySelectorAll("[data-ejemplo-pizarra]").forEach(function (b) {
      b.addEventListener("click", function () { resolver(b.getAttribute("data-ejemplo-pizarra")); });
    });
    historialEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pizarra]");
      if (!b) return;
      var p = J.datos.pizarras.find(function (x) { return x.id === b.getAttribute("data-pizarra"); });
      if (!p) return;
      J.voz.callar();
      actual = p;
      tablero.innerHTML = '<div class="tiza-pregunta">' + J.esc(p.pregunta) + "</div>";
      var dib = nuevoDibujo();
      p.contenido.split("\n").forEach(function (l) { var el = parsear(l); if (el) anadir(el, dib, false); });
      tablero.scrollTop = 0;
      pintarHistorial();
    });
    mostrarVacia();
    pintarHistorial();
  }

  function mostrarVacia() {
    tablero.innerHTML =
      '<div class="tiza-vacia">' +
      '<h2 class="tiza-titulo">La pizarra del profesor Jarvis</h2>' +
      "<p>Escribe o dicta cualquier duda: un ejercicio de mates, física o química, un concepto de biología, un análisis sintáctico… " +
      "y lo resolveré paso a paso, con todos los desarrollos, mientras te lo explico.</p>" +
      "</div>";
  }

  return { iniciar: iniciar, resolver: resolver, pintarHistorial: pintarHistorial, FORMATO: FORMATO, parsear: parsear };
})();
