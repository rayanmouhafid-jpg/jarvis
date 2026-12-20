/* ============================================================================
   AJUSTES (cerebros de IA, voz, datos) y PANEL DE MEMORIA (Obsidian).
   ============================================================================ */
window.J = window.J || {};

J.ajustes = (function () {
  function pintarProveedores() {
    var cont = document.getElementById("lista-proveedores");
    cont.innerHTML = Object.keys(J.ia.PROVEEDORES).map(function (id) {
      var p = J.ia.PROVEEDORES[id], c = J.ia.config(id);
      return `
        <article class="proveedor ${c.activo && c.clave ? "activo" : ""}" data-proveedor="${id}">
          <header>
            <label class="interruptor"><input type="checkbox" data-campo="activo" ${c.activo ? "checked" : ""}/> <strong>${p.nombre}</strong></label>
            <span class="proveedor-estado" data-estado></span>
          </header>
          <p class="ayuda">${p.nota} <a href="${p.claveEn}" target="_blank" rel="noopener">Conseguir clave gratis →</a></p>
          <div class="campos-fila">
            <label class="campo">Clave (API key)
              <input type="password" data-campo="clave" value="${J.esc(c.clave)}" placeholder="Pega aquí tu clave" autocomplete="off" />
            </label>
            ${p.urlEditable ? `<label class="campo" style="grid-column:1/-1">Dirección (termina en /v1)
              <input type="text" data-campo="url" value="${J.esc(c.url || "")}" placeholder="https://…/v1" />
            </label>` : ""}
            <label class="campo">Modelo
              <input type="text" data-campo="modelo" value="${J.esc(c.modelo)}" list="modelos-${id}" />
              <datalist id="modelos-${id}"></datalist>
            </label>
          </div>
          <div class="grupo">
            <button class="boton boton-peq" data-probar>Probar</button>
            <button class="boton boton-peq" data-ver-modelos>Ver modelos</button>
          </div>
        </article>`;
    }).join("");
  }

  function pintarLocal() {
    var e = J.ia.estado;
    var sel = document.getElementById("ajuste-modelo");
    var ayuda = document.getElementById("ajuste-ayuda-modelo");
    if (!e.local) {
      sel.innerHTML = "<option>— Ollama no responde —</option>";
      ayuda.textContent = "Ollama está apagado. Abre Jarvis desde su icono del Escritorio (lo arranca solo) o ejecuta INSTALAR.";
    } else if (!e.modelosLocales.length) {
      sel.innerHTML = "<option>— sin modelos —</option>";
      ayuda.textContent = "Ollama funciona pero no tiene modelos. Ejecuta INSTALAR para descargar uno.";
    } else {
      sel.innerHTML = e.modelosLocales.map(function (m) {
        return `<option ${m === J.datos.ajustes.modelo ? "selected" : ""}>${J.esc(m)}</option>`;
      }).join("");
      ayuda.textContent = "Ollama en línea · " + e.modelosLocales.length + " modelo(s). Funciona sin internet.";
    }
  }

  function pintarCadena() {
    var c = J.ia.cadena();
    document.getElementById("cadena-cerebros").innerHTML = c.length
      ? c.map(function (id, i) { return "<li><span>" + (i + 1) + "</span>" + J.esc(J.ia.nombreDe(id)) + "</li>"; }).join("")
      : '<li class="lista-vacia">Ningún cerebro listo todavía.</li>';
  }

  function resumenDatos() {
    var d = J.datos;
    var kb = Math.round((localStorage.getItem("jarvis.datos.v1") || "").length / 1024);
    document.getElementById("datos-resumen").textContent =
      d.tareas.length + " tareas · " + d.apuntes.length + " apuntes · " + d.recuerdos.length + " recuerdos · " + d.pizarras.length + " pizarras · " + kb + " KB";
  }

  function pintarVoz() {
    var a = J.datos.ajustes;
    document.getElementById("valor-velocidad").textContent = "×" + Number(a.velocidadVoz).toFixed(2);
    document.getElementById("valor-tono").textContent = Number(a.tonoVoz).toFixed(2);
    var m = J.voz.motor();
    document.getElementById("ayuda-motor-voz").textContent =
      m === "whisper" ? "Ahora mismo: Whisper (Groq). Muy preciso; el texto aparece al terminar de hablar."
      : m === "navegador" ? "Ahora mismo: dictado del navegador (necesita internet). Para más precisión pon una clave gratis de Groq."
      : "No hay forma de escuchar: abre Jarvis desde su icono o pon una clave de Groq.";
    J.voz.listaVoces().then(function (voces) {
      var sel = document.getElementById("ajuste-voz-nombre");
      var es = voces.filter(function (v) { return /^es/i.test(v.lang); });
      var otras = voces.filter(function (v) { return !/^es/i.test(v.lang); });
      sel.innerHTML = '<option value="">Automática (voz masculina española)</option>' +
        (es.length ? '<optgroup label="Español">' + es.map(op).join("") + "</optgroup>" : "") +
        (otras.length ? '<optgroup label="Otros idiomas">' + otras.map(op).join("") + "</optgroup>" : "");
      function op(v) { return '<option value="' + J.esc(v.name) + '"' + (v.name === a.vozNombre ? " selected" : "") + ">" + J.esc(v.name) + " (" + v.lang + ")</option>"; }
    });
  }

  function pintarEleven() {
    var e = J.voz.eleven();
    document.getElementById("eleven-activo").checked = !!e.activo;
    document.getElementById("eleven-clave").value = e.clave || "";
    document.getElementById("eleven-modelo").value = e.modelo || "eleven_flash_v2_5";
    var sel = document.getElementById("eleven-voz");
    if (e.voz && !sel.querySelector('option[value="' + e.voz + '"]')) {
      sel.insertAdjacentHTML("beforeend", '<option value="' + J.esc(e.voz) + '">' + J.esc(e.vozNombre || e.voz) + "</option>");
    }
    sel.value = e.voz || J.voz.VOZ_DEFECTO;
    var est = document.getElementById("eleven-estado");
    est.className = "proveedor-estado " + (e.activo && e.clave ? "ok" : "");
    est.textContent = e.activo && e.clave ? "● Activa" : "Desactivada";
  }

  function pintar() {
    pintarEleven();
    var a = J.datos.ajustes;
    document.getElementById("ajuste-url").value = a.url;
    document.getElementById("ajuste-nombre").value = a.nombre;
    document.getElementById("ajuste-ciudad").value = a.ciudad || "";
    document.getElementById("ajuste-personalidad").value = a.personalidad;
    document.getElementById("ajuste-voz").checked = a.voz;
    document.getElementById("ajuste-voz-continua").checked = a.vozContinua;
    document.getElementById("ajuste-velocidad").value = a.velocidadVoz;
    document.getElementById("ajuste-tono").value = a.tonoVoz;
    document.getElementById("ajuste-motor-voz").value = a.motorVoz || "auto";
    pintarVoz();
    document.getElementById("ajuste-animacion").checked = a.animacion;
    document.querySelectorAll('input[name="cerebro"]').forEach(function (r) { r.checked = r.value === a.cerebro; });
    pintarProveedores();
    pintarLocal();
    pintarCadena();
    resumenDatos();
  }

  function iniciar() {
    var a = J.datos.ajustes;
    function cambio(id, prop, transformar) {
      document.getElementById(id).addEventListener("change", function (e) {
        a[prop] = transformar ? transformar(e.target) : e.target.value.trim();
        J.guardar();
        if (prop === "url") J.ia.comprobarLocal();
        if (prop === "animacion") document.body.classList.toggle("sin-animacion", !a.animacion);
        if (prop === "nombre") { J.refrescar(); J.memoria.sincronizar(); }
      });
    }
    cambio("ajuste-url", "url");
    cambio("ajuste-nombre", "nombre");
    cambio("ajuste-ciudad", "ciudad");
    cambio("ajuste-personalidad", "personalidad");
    cambio("ajuste-voz", "voz", function (el) { return el.checked; });
    cambio("ajuste-voz-continua", "vozContinua", function (el) { return el.checked; });
    cambio("ajuste-velocidad", "velocidadVoz", function (el) { return parseFloat(el.value) || 1.25; });
    cambio("ajuste-tono", "tonoVoz", function (el) { return parseFloat(el.value) || 0.9; });
    cambio("ajuste-voz-nombre", "vozNombre");
    cambio("ajuste-motor-voz", "motorVoz");
    ["ajuste-velocidad", "ajuste-tono", "ajuste-motor-voz", "ajuste-voz-nombre"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", function () {
        pintarVoz();
        if (id !== "ajuste-motor-voz") J.voz.hablar("Así sueno ahora.", true);
      });
    });
    document.getElementById("ajuste-probar-mic").addEventListener("click", function () {
      var res = document.getElementById("resultado-mic");
      res.textContent = "🎙 Habla ahora…";
      J.voz.escuchar({
        alParcial: function (t) { res.textContent = "🎙 " + t; },
        alFinal: function (t) { res.textContent = "✓ He entendido: «" + t + "»"; },
        alVacio: function () { res.textContent = "No he oído nada. Acércate al micrófono y vuelve a probar."; },
        alError: function (m) { res.textContent = "✗ " + m; },
      });
    });
    cambio("ajuste-animacion", "animacion", function (el) { return el.checked; });
    document.getElementById("ajuste-probar-voz").addEventListener("click", function () {
      J.voz.hablar("Buenas, " + (a.nombre || "señor") + ". Soy Jarvis. Todos los sistemas funcionan correctamente.", true);
    });
    document.querySelectorAll('input[name="cerebro"]').forEach(function (r) {
      r.addEventListener("change", function () { a.cerebro = r.value; J.guardar(); pintarCadena(); J.refrescarCerebro(); });
    });
    document.getElementById("ajuste-modelo").addEventListener("change", function (e) {
      a.modelo = e.target.value; J.guardar(); pintarCadena(); J.refrescarCerebro();
    });
    document.getElementById("ajuste-recargar").addEventListener("click", function () { J.ia.comprobarLocal(); });
    document.addEventListener("ia-estado", function () { pintarLocal(); pintarCadena(); });

    // ElevenLabs
    function guardarEleven() {
      var e = J.voz.eleven();
      e.activo = document.getElementById("eleven-activo").checked;
      e.clave = document.getElementById("eleven-clave").value.trim();
      e.modelo = document.getElementById("eleven-modelo").value;
      var sel = document.getElementById("eleven-voz");
      e.voz = sel.value;
      e.vozNombre = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : "";
      J.guardar();
      pintarEleven();
    }
    ["eleven-activo", "eleven-modelo", "eleven-voz"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", guardarEleven);
    });
    document.getElementById("eleven-clave").addEventListener("change", function () {
      if (this.value.trim()) document.getElementById("eleven-activo").checked = true;
      guardarEleven();
    });
    document.getElementById("eleven-probar").addEventListener("click", function () {
      guardarEleven();
      var e = J.voz.eleven();
      if (!e.clave) { J.aviso("Pega primero tu clave de ElevenLabs.", true); return; }
      if (!e.activo) { document.getElementById("eleven-activo").checked = true; guardarEleven(); }
      J.voz.hablar("Buenas, " + (J.datos.ajustes.nombre || "señor") + ". Soy Jarvis. A partir de ahora hablaré con esta voz.", true);
    });
    document.getElementById("eleven-cargar").addEventListener("click", async function () {
      guardarEleven();
      var est = document.getElementById("eleven-estado");
      est.className = "proveedor-estado"; est.textContent = "Cargando voces…";
      try {
        var voces = await J.voz.vocesEleven();
        var actual = J.voz.eleven().voz;
        document.getElementById("eleven-voz").innerHTML = voces.map(function (v) {
          return '<option value="' + J.esc(v.id) + '"' + (v.id === actual ? " selected" : "") + ">" + J.esc(v.nombre) + (v.detalle ? " · " + J.esc(v.detalle) : "") + "</option>";
        }).join("");
        guardarEleven();
        est.className = "proveedor-estado ok"; est.textContent = voces.length + " voces cargadas";
      } catch (err) { est.className = "proveedor-estado mal"; est.textContent = "✗ " + err.message; }
    });

    // Proveedores en la nube
    var lista = document.getElementById("lista-proveedores");
    lista.addEventListener("change", function (e) {
      var art = e.target.closest("[data-proveedor]"), campo = e.target.getAttribute("data-campo");
      if (!art || !campo) return;
      var c = J.ia.config(art.getAttribute("data-proveedor"));
      c[campo] = campo === "activo" ? e.target.checked : e.target.value.trim();
      if (campo === "clave" && c.clave && !c.activo) { c.activo = true; art.querySelector('[data-campo="activo"]').checked = true; }
      J.guardar();
      art.classList.toggle("activo", c.activo && !!c.clave);
      pintarVoz();
      pintarCadena();
      J.refrescarCerebro();
    });
    lista.addEventListener("click", async function (e) {
      var art = e.target.closest("[data-proveedor]");
      if (!art) return;
      var id = art.getAttribute("data-proveedor"), est = art.querySelector("[data-estado]");
      if (e.target.closest("[data-probar]")) {
        est.className = "proveedor-estado"; est.textContent = "Probando…";
        try { await J.ia.probar(id); est.className = "proveedor-estado ok"; est.textContent = "✓ Funciona"; }
        catch (err) { est.className = "proveedor-estado mal"; est.textContent = "✗ " + err.message.slice(0, 80); }
      }
      if (e.target.closest("[data-ver-modelos]")) {
        est.className = "proveedor-estado"; est.textContent = "Cargando modelos…";
        try {
          var m = await J.ia.modelos(id);
          art.querySelector("datalist").innerHTML = m.map(function (x) { return '<option value="' + J.esc(x) + '">'; }).join("");
          est.className = "proveedor-estado ok"; est.textContent = m.length + " modelos: haz clic en el campo Modelo";
        } catch (err) { est.className = "proveedor-estado mal"; est.textContent = "✗ " + err.message; }
      }
    });

    // Datos
    document.getElementById("datos-exportar").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(J.datos, null, 2)], { type: "application/json" });
      var enlace = document.createElement("a");
      enlace.href = URL.createObjectURL(blob);
      enlace.download = "jarvis-copia-" + J.hoyIso() + ".json";
      enlace.click();
      setTimeout(function () { URL.revokeObjectURL(enlace.href); }, 1000);
    });
    document.getElementById("datos-importar").addEventListener("change", function (e) {
      var f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      var lector = new FileReader();
      lector.onload = function () {
        try {
          var d = JSON.parse(lector.result);
          if (!confirm("Esto sustituye tus datos actuales por los de la copia. ¿Continuar?")) return;
          J.reemplazarDatos(d);
          location.reload();
        } catch (err) { J.aviso("Ese archivo no es una copia válida de Jarvis.", true); }
      };
      lector.readAsText(f);
    });
    document.getElementById("datos-borrar").addEventListener("click", function () {
      if (!confirm("¿Borrar TODA tu agenda, apuntes, recuerdos y conversación? No se puede deshacer.")) return;
      if (!confirm("¿Seguro? Te recomiendo descargar antes una copia.")) return;
      J.borrarTodo();
      location.reload();
    });
  }

  return { iniciar: iniciar, pintar: pintar, pintarCadena: pintarCadena };
})();

/* ---------------- PANEL DE MEMORIA ---------------- */
J.panelMemoria = (function () {
  var TIPOS = { perfil: "Sobre ti", hecho: "Recuerdo", resumen: "Conversación" };

  function pintarEstado() {
    var e = J.memoria.estado();
    var caja = document.getElementById("boveda-estado");
    var boton = document.getElementById("boveda-conectar");
    var textos = {
      "conectada": ["Conectada a la bóveda «" + J.memoria.nombreBoveda() + "»", "Todo lo que Jarvis aprende se guarda como notas en Obsidian (carpeta Jarvis). " + J.memoria.totalNotas() + " fragmentos de notas indexados.", "Cambiar carpeta"],
      "pendiente-permiso": ["Bóveda «" + J.memoria.nombreBoveda() + "» sin permiso", "Windows pide confirmar el acceso cada vez que abres Jarvis. Pulsa el botón para reconectar.", "Reconectar bóveda"],
      "sin-conectar": ["Sin bóveda de Obsidian", "La memoria ya funciona dentro de Jarvis. Conecta una carpeta (tu bóveda de Obsidian o una nueva) para tenerla también como notas y que Jarvis lea tus propias notas.", "Conectar bóveda de Obsidian"],
      "no-soportado": ["Este navegador no puede escribir carpetas", "Abre Jarvis desde su icono (usa Edge) para conectar Obsidian.", ""],
    }[e];
    caja.className = "boveda-estado " + e;
    caja.querySelector("strong").textContent = textos[0];
    caja.querySelector("p").textContent = textos[1];
    boton.hidden = !textos[2];
    boton.textContent = textos[2];
    document.querySelectorAll("[data-memoria-total]").forEach(function (el) { el.textContent = J.datos.recuerdos.length; });
    var aviso = document.getElementById("aviso-boveda");
    if (aviso) aviso.hidden = e !== "pendiente-permiso";
  }

  function pintarLista() {
    var filtro = document.getElementById("memoria-filtro").value;
    var q = document.getElementById("memoria-buscar").value.trim();
    var ul = document.getElementById("memoria-lista");
    if (q) {
      var r = J.memoria.buscar(q, 12);
      ul.innerHTML = r.length
        ? r.map(function (d) { return '<li class="recuerdo"><span class="recuerdo-tipo">' + J.esc(d.fuente) + "</span><p>" + J.esc(d.texto.slice(0, 400)) + "</p></li>"; }).join("")
        : '<li class="lista-vacia">No encuentro nada sobre eso en la memoria.</li>';
      return;
    }
    var lista = J.datos.recuerdos.filter(function (r) { return !filtro || r.tipo === filtro; }).slice().reverse();
    ul.innerHTML = lista.length
      ? lista.map(function (r) {
          var d = new Date(r.fecha);
          return '<li class="recuerdo"><span class="recuerdo-tipo">' + TIPOS[r.tipo] + " · " + d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear() +
            '</span><p>' + J.esc(r.texto) + '</p><button class="enlace" data-olvidar="' + r.id + '">Olvidar</button></li>';
        }).join("")
      : '<li class="lista-vacia">Jarvis aún no recuerda nada. Cuéntale cosas sobre ti en el chat o añádelas aquí.</li>';
  }

  function iniciar() {
    document.getElementById("boveda-conectar").addEventListener("click", async function () {
      try {
        if (J.memoria.estado() === "pendiente-permiso") await J.memoria.reconectar();
        else await J.memoria.elegir();
        J.aviso("Bóveda conectada. Sincronizando memoria…");
      } catch (e) { if (e.name !== "AbortError") J.aviso("No se pudo conectar la carpeta.", true); }
    });
    var reconectar = document.getElementById("aviso-boveda");
    if (reconectar) reconectar.addEventListener("click", function () { J.memoria.reconectar(); });
    document.getElementById("boveda-reindexar").addEventListener("click", function () { J.memoria.indexar(); J.aviso("Releyendo la bóveda…"); });
    document.getElementById("memoria-buscar").addEventListener("input", pintarLista);
    document.getElementById("memoria-filtro").addEventListener("change", pintarLista);
    document.getElementById("memoria-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var inp = document.getElementById("memoria-nuevo");
      if (J.memoria.recordar(inp.value, document.getElementById("memoria-nuevo-tipo").value)) { inp.value = ""; J.aviso("Recordado"); }
    });
    document.getElementById("memoria-lista").addEventListener("click", function (e) {
      var b = e.target.closest("[data-olvidar]");
      if (b) J.memoria.olvidar(b.getAttribute("data-olvidar"));
    });
    document.addEventListener("memoria-cambio", function () { pintarLista(); pintarEstado(); });
    document.addEventListener("memoria-boveda", pintarEstado);
    pintarEstado();
    pintarLista();
  }

  return { iniciar: iniciar, pintar: function () { pintarEstado(); pintarLista(); } };
})();
