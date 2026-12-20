/* ============================================================================
   COLORES DE JARVIS: una paleta corta de tonos que quedan bien en negro.
   Cambia el color de toda la interfaz y del núcleo de partículas.
   ============================================================================ */
window.J = window.J || {};

J.tema = (function () {
  var TEMAS = {
    rojo:    { nombre: "Rojo Stark",   rgb: [255, 42, 61],   claro: "#ff6b78", osc: "#c4101f", suave: "#ffc0c6", fondo: "#4a0810" },
    azul:    { nombre: "Azul reactor", rgb: [47, 140, 255],  claro: "#7ab8ff", osc: "#1659c7", suave: "#c4ddff", fondo: "#0a2a5c" },
    celeste: { nombre: "Celeste",      rgb: [92, 208, 255],  claro: "#a6e6ff", osc: "#1d9ccf", suave: "#d6f4ff", fondo: "#0a3a4f" },
    cian:    { nombre: "Holograma",    rgb: [25, 227, 210],  claro: "#7af2e8", osc: "#0ea89b", suave: "#c8fbf6", fondo: "#053d38" },
    violeta: { nombre: "Nebulosa",     rgb: [155, 107, 255], claro: "#c4a8ff", osc: "#6b3fe0", suave: "#e4d8ff", fondo: "#24124f" },
    dorado:  { nombre: "Oro Mark",     rgb: [255, 181, 71],  claro: "#ffd38a", osc: "#d18a1c", suave: "#ffe9c4", fondo: "#4a2e05" },
    rosa:    { nombre: "Sakura",       rgb: [255, 95, 162],  claro: "#ff9cc6", osc: "#d62f78", suave: "#ffd3e6", fondo: "#4f0f2b" },
  };

  function aplicar(id) {
    var t = TEMAS[id] || TEMAS.rojo;
    var r = document.documentElement.style;
    r.setProperty("--acento-rgb", t.rgb.join(", "));
    r.setProperty("--acento-claro", t.claro);
    r.setProperty("--acento-osc", t.osc);
    r.setProperty("--acento-suave", t.suave);
    r.setProperty("--rojo-osc", t.fondo);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", "#030303");
    if (J.nucleo && J.nucleo.color) J.nucleo.color(t.rgb);
    document.querySelectorAll("[data-tema]").forEach(function (b) { b.classList.toggle("activo", b.getAttribute("data-tema") === id); });
  }

  function pintarSelector() {
    var cont = document.getElementById("selector-tema");
    if (!cont) return;
    cont.innerHTML = Object.keys(TEMAS).map(function (id) {
      var t = TEMAS[id];
      return '<button type="button" class="muestra-tema" data-tema="' + id + '" title="' + t.nombre + '" style="--c: rgb(' + t.rgb.join(",") + ')"><span></span><small>' + t.nombre + "</small></button>";
    }).join("");
    cont.addEventListener("click", function (e) {
      var b = e.target.closest("[data-tema]");
      if (!b) return;
      J.datos.ajustes.tema = b.getAttribute("data-tema");
      J.guardar();
      aplicar(J.datos.ajustes.tema);
    });
  }

  function iniciar() {
    pintarSelector();
    aplicar(J.datos.ajustes.tema || "rojo");
  }

  return { iniciar: iniciar, aplicar: aplicar, TEMAS: TEMAS, actual: function () { return TEMAS[J.datos.ajustes.tema] || TEMAS.rojo; } };
})();
