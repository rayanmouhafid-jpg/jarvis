/* ============================================================================
   ALMACÉN: guarda todo (agenda, apuntes, chat, ajustes) en este ordenador
   usando el almacenamiento local del navegador. Nada sale a internet.
   ============================================================================ */
window.J = window.J || {};

(function () {
  var CLAVE = "jarvis.datos.v1";

  var PREDETERMINADO = {
    ajustes: {
      url: "http://localhost:11434",
      modelo: "",
      nombre: "",
      personalidad: "",
      voz: true,
      vozContinua: false,
      velocidadVoz: 1.25,
      tonoVoz: 0.9,
      vozNombre: "",         // vacío = elegir automáticamente una voz masculina española
      motorVoz: "auto",      // auto | whisper | navegador
      v3: true,
      animacion: true,
      cerebro: "auto",       // "auto" = IAs gratis en la nube y, si fallan, Ollama local · "local" = solo Ollama
      proveedores: {},       // { groq: {clave, modelo, activo}, gemini: {...}, ... }
    },
    tareas: [],   // {id, titulo, fecha:'AAAA-MM-DD', hora, tipo, asignatura, detalle, hecha}
    apuntes: [],  // {id, titulo, asignatura, contenido, creado, editado}
    chat: [],     // {rol:'user'|'assistant', contenido, fecha}
    recuerdos: [], // {id, texto, tipo:'perfil'|'hecho'|'resumen', fecha, sync}
    pizarras: [],  // {id, pregunta, contenido, fecha}
  };

  function copia(o) { return JSON.parse(JSON.stringify(o)); }

  function cargar() {
    try {
      var guardado = JSON.parse(localStorage.getItem(CLAVE));
      if (!guardado) return copia(PREDETERMINADO);
      var d = copia(PREDETERMINADO);
      d.ajustes = Object.assign(d.ajustes, guardado.ajustes || {});
      d.tareas = guardado.tareas || [];
      d.apuntes = guardado.apuntes || [];
      d.chat = guardado.chat || [];
      d.recuerdos = guardado.recuerdos || [];
      d.pizarras = guardado.pizarras || [];
      d.ajustes.proveedores = Object.assign({}, (guardado.ajustes || {}).proveedores || {});
      // Actualización: la velocidad antigua por defecto (1.05) pasa a la nueva, más rápida
      if (d.ajustes.velocidadVoz === 1.05) d.ajustes.velocidadVoz = 1.25;
      // Actualización v3: se activa la voz de Jarvis una vez
      if (!d.ajustes.v3) { d.ajustes.voz = true; d.ajustes.v3 = true; }
      return d;
    } catch (e) {
      return copia(PREDETERMINADO);
    }
  }

  J.datos = cargar();

  J.guardar = function () {
    if (J.modoPrueba) return; // el banco de pruebas usa datos de mentira: no se guardan
    try {
      localStorage.setItem(CLAVE, JSON.stringify(J.datos));
    } catch (e) {
      J.aviso("No se pudo guardar: el almacenamiento está lleno. Descarga una copia y borra apuntes grandes.", true);
    }
  };

  J.reemplazarDatos = function (nuevos) {
    var d = copia(PREDETERMINADO);
    d.ajustes = Object.assign(d.ajustes, nuevos.ajustes || {});
    d.tareas = Array.isArray(nuevos.tareas) ? nuevos.tareas : [];
    d.apuntes = Array.isArray(nuevos.apuntes) ? nuevos.apuntes : [];
    d.chat = Array.isArray(nuevos.chat) ? nuevos.chat : [];
    d.recuerdos = Array.isArray(nuevos.recuerdos) ? nuevos.recuerdos : [];
    d.pizarras = Array.isArray(nuevos.pizarras) ? nuevos.pizarras : [];
    J.datos = d;
    J.guardar();
  };

  J.borrarTodo = function () {
    J.datos = copia(PREDETERMINADO);
    J.guardar();
  };

  /* ---------- utilidades comunes ---------- */
  J.uid = function () {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };

  J.esc = function (t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };

  /* Fechas en formato local AAAA-MM-DD (sin líos de zona horaria) */
  J.isoFecha = function (d) {
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var dia = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + dia;
  };
  J.deIso = function (s) {
    var p = s.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  };
  J.hoyIso = function () { return J.isoFecha(new Date()); };
  J.sumarDias = function (d, n) { var r = new Date(d); r.setDate(r.getDate() + n); return r; };
  J.lunesDe = function (d) {
    var r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dia = (r.getDay() + 6) % 7; // lunes = 0
    return J.sumarDias(r, -dia);
  };

  J.DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  J.MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  J.fechaLarga = function (iso) {
    var d = J.deIso(iso);
    return J.DIAS[(d.getDay() + 6) % 7] + " " + d.getDate() + " de " + J.MESES[d.getMonth()];
  };
  J.fechaCorta = function (iso) {
    var d = J.deIso(iso);
    return J.DIAS[(d.getDay() + 6) % 7].slice(0, 3) + " " + d.getDate() + "/" + (d.getMonth() + 1);
  };

  J.TIPOS = {
    clase: { nombre: "Clase", color: "#8a8f98" },
    tarea: { nombre: "Deberes / tarea", color: "#ff6b6b" },
    examen: { nombre: "Examen", color: "#ff2a3d" },
    entrega: { nombre: "Entrega", color: "#ff8a3d" },
    estudio: { nombre: "Estudio", color: "#e3374e" },
    personal: { nombre: "Personal", color: "#c9a7ad" },
  };

  /* Aviso flotante breve */
  var temporizador;
  J.aviso = function (texto, error) {
    var el = document.getElementById("aviso");
    if (!el) return;
    el.textContent = texto;
    el.classList.toggle("error", !!error);
    el.classList.add("visible");
    clearTimeout(temporizador);
    temporizador = setTimeout(function () { el.classList.remove("visible"); }, 3200);
  };
})();
