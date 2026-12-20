/* ============================================================================
   ARRANQUE: secuencia de inicio, navegación, reloj y paneles del HUD.
   ============================================================================ */
window.J = window.J || {};

(function () {
  var TITULOS = {
    jarvis: ["Sistema", "J.A.R.V.I.S."],
    pizarra: ["Profesor", "Pizarra"],
    agenda: ["Organización", "Agenda semanal"],
    estudio: ["Aprendizaje", "Estudio y apuntes"],
    memoria: ["Memoria", "Memoria infinita"],
    ajustes: ["Configuración", "Ajustes"],
  };

  function ir(vista) {
    if (vista === "inicio" || vista === "chat") vista = "jarvis";
    if (!TITULOS[vista]) vista = "jarvis";
    document.querySelectorAll(".vista").forEach(function (v) { v.classList.toggle("activa", v.id === "vista-" + vista); });
    document.querySelectorAll(".menu-item").forEach(function (b) { b.classList.toggle("activo", b.getAttribute("data-vista") === vista); });
    document.getElementById("subtitulo-vista").textContent = TITULOS[vista][0];
    document.getElementById("titulo-vista").textContent = TITULOS[vista][1];
    document.body.setAttribute("data-vista", vista);
    if (location.hash !== "#" + vista) history.replaceState(null, "", "#" + vista);
    if (vista === "jarvis") setTimeout(J.chat.enfocar, 50);
    if (vista === "ajustes") J.ajustes.pintar();
    if (vista === "memoria") J.panelMemoria.pintar();
  }
  J.ir = ir;

  function reloj() {
    var d = new Date();
    document.getElementById("reloj-hora").textContent =
      String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    document.getElementById("reloj-fecha").textContent = J.fechaLarga(J.hoyIso());
  }

  /* Telemetría de la barra superior: cerebro activo y memoria */
  J.refrescarCerebro = function (nombre) {
    var cadena = J.ia.cadena();
    var txt = nombre || (cadena.length ? J.ia.nombreDe(cadena[0]) : "Sin cerebro");
    document.querySelectorAll("[data-cerebro]").forEach(function (el) { el.textContent = txt; });
    var en = cadena.length > 0;
    document.querySelectorAll("[data-cerebro-estado]").forEach(function (el) {
      el.className = "led " + (en ? "led-on" : "led-off");
    });
    document.querySelectorAll("[data-cerebros-total]").forEach(function (el) { el.textContent = cadena.length; });
  };

  function pintarPaneles() {
    var hoy = J.hoyIso();
    var en7 = J.isoFecha(J.sumarDias(new Date(), 7));
    var en30 = J.isoFecha(J.sumarDias(new Date(), 30));
    var tareas = J.datos.tareas.slice().sort(J.agenda.ordenar);
    var deHoy = tareas.filter(function (t) { return t.fecha === hoy; });
    var proximas = tareas.filter(function (t) { return t.fecha > hoy && t.fecha <= en7 && !t.hecha; });
    var importantes = tareas.filter(function (t) {
      return (t.tipo === "examen" || t.tipo === "entrega") && t.fecha >= hoy && t.fecha <= en30 && !t.hecha;
    });

    function lista(id, items, vacio, conFecha) {
      var el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = items.length
        ? items.slice(0, 6).map(function (t) { return J.agenda.htmlTarea(t, conFecha); }).join("")
        : '<li class="lista-vacia">' + vacio + "</li>";
    }
    lista("lista-hoy", deHoy, "Nada para hoy.", false);
    lista("lista-proximas", proximas.concat(importantes.filter(function (t) { return t.fecha > en7; })), "Nada en los próximos días.", true);

    var pendientes = deHoy.filter(function (t) { return !t.hecha; }).length;
    document.getElementById("cuenta-hoy").textContent = pendientes;

    // Cuenta atrás al próximo examen / entrega
    var cuenta = document.getElementById("cuenta-atras");
    if (importantes.length) {
      var t0 = importantes[0];
      var dias = Math.round((J.deIso(t0.fecha) - J.deIso(hoy)) / 86400000);
      cuenta.innerHTML = '<strong>' + (dias === 0 ? "HOY" : dias) + '</strong><span>' + (dias === 0 ? "" : dias === 1 ? "día" : "días") +
        '</span><p>' + J.esc(t0.titulo) + "</p><small>" + J.TIPOS[t0.tipo].nombre + " · " + J.fechaCorta(t0.fecha) + "</small>";
    } else {
      cuenta.innerHTML = '<strong>—</strong><p>Sin exámenes ni entregas en 30 días.</p>';
    }

    // Saludo
    var h = new Date().getHours();
    var saludo = h < 6 ? "Buenas noches" : h < 14 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
    var nombre = J.datos.ajustes.nombre;
    document.getElementById("saludo-texto").textContent = saludo + (nombre ? ", " + nombre : "") + ".";
    var frase = pendientes ? pendientes + (pendientes === 1 ? " tarea pendiente hoy" : " tareas pendientes hoy") : "Nada pendiente hoy";
    document.getElementById("saludo-resumen").textContent = frase;

    // Métricas
    document.getElementById("met-apuntes").textContent = J.datos.apuntes.length;
    document.getElementById("met-pizarras").textContent = J.datos.pizarras.length;
    document.querySelectorAll("[data-memoria-total]").forEach(function (el) { el.textContent = J.datos.recuerdos.length; });
    var semana = J.lunesDe(new Date()), fin = J.isoFecha(J.sumarDias(semana, 6)), ini = J.isoFecha(semana);
    var deSemana = J.datos.tareas.filter(function (t) { return t.fecha >= ini && t.fecha <= fin; });
    var hechas = deSemana.filter(function (t) { return t.hecha; }).length;
    var pct = deSemana.length ? Math.round(hechas / deSemana.length * 100) : 0;
    document.getElementById("met-semana").textContent = pct + "%";
    document.getElementById("met-semana-barra").style.width = pct + "%";
  }

  J.refrescar = function () {
    pintarPaneles();
    J.agenda.pintar();
    J.estudio.pintar();
  };

  /* Secuencia de arranque estilo HUD */
  function arranque() {
    var capa = document.getElementById("arranque");
    if (!capa) return;
    if (sessionStorage.getItem("jarvis-arrancado") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      capa.remove();
      return;
    }
    sessionStorage.setItem("jarvis-arrancado", "1");
    var lineas = [
      "Iniciando J.A.R.V.I.S.…",
      "Cargando núcleo de memoria · " + J.datos.recuerdos.length + " recuerdos",
      "Sincronizando agenda · " + J.datos.tareas.length + " tareas",
      "Conectando cerebros de IA…",
      "Todos los sistemas operativos.",
    ];
    var ul = capa.querySelector("ul");
    lineas.forEach(function (l, i) {
      setTimeout(function () { var li = document.createElement("li"); li.textContent = l; ul.appendChild(li); }, 200 + i * 260);
    });
    setTimeout(function () { capa.classList.add("fuera"); }, 1750);
    setTimeout(function () { capa.remove(); }, 2400);
  }

  /* Primera vez en http://localhost: se traen los datos de la versión anterior */
  function importarVersionAnterior() {
    if (!/^https?:/.test(location.protocol) || localStorage.getItem("jarvis.importado")) return;
    var d = J.datos;
    var vacio = !d.tareas.length && !d.apuntes.length && !d.recuerdos.length && !d.chat.length && !d.pizarras.length;
    localStorage.setItem("jarvis.importado", "1");
    if (!vacio) return;
    fetch("/__migrado", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (viejo) {
      if (viejo && (viejo.tareas || viejo.apuntes || viejo.recuerdos)) {
        J.reemplazarDatos(viejo);
        location.reload();
      }
    }).catch(function () {});
  }

  /* Aviso «Jarvis se ha actualizado» */
  function avisarActualizacion() {
    if (!/^https?:/.test(location.protocol)) return;
    fetch("/version.txt", { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (v) {
      v = (v || "").trim();
      if (!v) return;
      document.querySelectorAll("[data-version]").forEach(function (el) { el.textContent = "v" + v; });
      var antes = localStorage.getItem("jarvis.version");
      localStorage.setItem("jarvis.version", v);
      if (antes && antes !== v) setTimeout(function () { J.aviso("Jarvis se ha actualizado a la versión " + v); }, 2600);
    }).catch(function () {});
  }

  document.addEventListener("DOMContentLoaded", function () {
    importarVersionAnterior();
    avisarActualizacion();
    if (!J.datos.ajustes.animacion) document.body.classList.add("sin-animacion");
    arranque();
    J.nucleo.iniciar();
    J.tema.iniciar();
    J.chat.iniciar();
    J.pizarra.iniciar();
    J.agenda.iniciar();
    J.estudio.iniciar();
    J.ajustes.iniciar();
    J.panelMemoria.iniciar();
    J.pruebas.iniciar();
    J.memoria.iniciar();
    pintarPaneles();

    document.querySelectorAll(".menu-item").forEach(function (b) {
      b.addEventListener("click", function () { ir(b.getAttribute("data-vista")); });
    });
    document.querySelectorAll("[data-ir]").forEach(function (b) {
      b.addEventListener("click", function () {
        ir(b.getAttribute("data-ir"));
        var accion = b.getAttribute("data-accion");
        if (accion === "nueva-tarea") J.agenda.nueva();
        if (accion === "nuevo-apunte") J.estudio.nuevo();
      });
    });
    document.querySelectorAll("[data-cerrar]").forEach(function (b) {
      b.addEventListener("click", function () { b.closest("dialog").close(); });
    });
    // Atajos: Ctrl+Espacio = hablar con Jarvis · Esc = callar
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey && e.code === "Space") { e.preventDefault(); ir("jarvis"); J.chat.escuchar(); }
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) { J.voz.callar(); J.voz.parar(); }
    });
    document.addEventListener("ia-cerebro", function (e) { J.refrescarCerebro(e.detail); });
    document.addEventListener("ia-estado", function () { J.refrescarCerebro(); });

    reloj();
    var diaMostrado = J.hoyIso();
    setInterval(function () {
      reloj();
      if (J.hoyIso() !== diaMostrado) { diaMostrado = J.hoyIso(); J.refrescar(); }
    }, 15000);

    ir(location.hash.replace("#", "") || "jarvis");
    J.refrescarCerebro();
    J.ia.comprobarLocal();
    setInterval(J.ia.comprobarLocal, 30000);
  });
})();
