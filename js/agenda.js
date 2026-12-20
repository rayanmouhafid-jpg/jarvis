/* ============================================================================
   AGENDA SEMANAL: todo lo que tienes que hacer, organizado por semanas.
   ============================================================================ */
window.J = window.J || {};

J.agenda = (function () {
  var lunes = J.lunesDe(new Date());
  var editando = null; // id de la tarea que se edita

  function ordenar(a, b) {
    return (a.fecha + (a.hora || "99:99")).localeCompare(b.fecha + (b.hora || "99:99"));
  }

  /* HTML de una tarea (se usa también en el panel de inicio) */
  function htmlTarea(t, conFecha) {
    var tipo = J.TIPOS[t.tipo] || J.TIPOS.personal;
    return `
      <li class="tarea ${t.hecha ? "hecha" : ""}" data-id="${t.id}" style="--color:${tipo.color}">
        <button class="tarea-check" data-accion="alternar" aria-label="Marcar como hecha" title="Marcar como hecha"></button>
        <button class="tarea-info" data-accion="editar">
          <span class="tarea-titulo">${J.esc(t.titulo)}</span>
          <span class="tarea-meta">
            ${conFecha ? `<span>${J.fechaCorta(t.fecha)}</span>` : ""}
            ${t.hora ? `<span>${t.hora}</span>` : ""}
            <span class="tarea-tipo">${tipo.nombre}</span>
            ${t.asignatura ? `<span>${J.esc(t.asignatura)}</span>` : ""}
          </span>
        </button>
      </li>`;
  }

  function pintar() {
    var filtro = document.getElementById("filtro-tipo").value;
    var domingo = J.sumarDias(lunes, 6);
    document.getElementById("rango-semana").textContent =
      lunes.getDate() + " " + J.MESES[lunes.getMonth()].slice(0, 3) + " – " +
      domingo.getDate() + " " + J.MESES[domingo.getMonth()].slice(0, 3) + " " + domingo.getFullYear();

    var hoy = J.hoyIso();
    var html = "";
    var total = 0, hechas = 0;
    for (var i = 0; i < 7; i++) {
      var iso = J.isoFecha(J.sumarDias(lunes, i));
      var delDia = J.datos.tareas
        .filter(function (t) { return t.fecha === iso && (!filtro || t.tipo === filtro); })
        .sort(ordenar);
      total += delDia.length;
      hechas += delDia.filter(function (t) { return t.hecha; }).length;
      var d = J.deIso(iso);
      html += `
        <div class="dia ${iso === hoy ? "dia-hoy" : ""} ${iso < hoy ? "dia-pasado" : ""}" data-fecha="${iso}">
          <header>
            <span class="dia-nombre">${J.DIAS[i]}</span>
            <span class="dia-num">${d.getDate()}</span>
          </header>
          <ul class="lista-tareas">${delDia.map(function (t) { return htmlTarea(t, false); }).join("")}</ul>
          <button class="dia-anadir" data-accion="anadir" data-fecha="${iso}">+ Añadir</button>
        </div>`;
    }
    document.getElementById("semana").innerHTML = html;
    var pct = total ? Math.round((hechas / total) * 100) : 0;
    document.getElementById("progreso-relleno").style.width = pct + "%";
    document.getElementById("progreso-texto").textContent = total
      ? hechas + " de " + total + " tareas completadas esta semana (" + pct + "%)"
      : "No hay nada apuntado esta semana";
  }

  function rellenarTipos() {
    var opciones = Object.keys(J.TIPOS).map(function (k) {
      return `<option value="${k}">${J.TIPOS[k].nombre}</option>`;
    }).join("");
    document.getElementById("tarea-tipo").innerHTML = opciones;
    document.getElementById("filtro-tipo").innerHTML = '<option value="">Todos los tipos</option>' + opciones;
  }

  function abrirModal(tarea, fecha) {
    editando = tarea ? tarea.id : null;
    document.getElementById("modal-tarea-titulo").textContent = tarea ? "Editar tarea" : "Nueva tarea";
    document.getElementById("tarea-titulo").value = tarea ? tarea.titulo : "";
    document.getElementById("tarea-fecha").value = tarea ? tarea.fecha : fecha || J.hoyIso();
    document.getElementById("tarea-hora").value = tarea ? tarea.hora || "" : "";
    document.getElementById("tarea-tipo").value = tarea ? tarea.tipo : "tarea";
    document.getElementById("tarea-asignatura").value = tarea ? tarea.asignatura || "" : "";
    document.getElementById("tarea-detalle").value = tarea ? tarea.detalle || "" : "";
    document.getElementById("tarea-repetir").value = "0";
    document.getElementById("tarea-repetir").closest(".campo").hidden = !!tarea;
    document.getElementById("tarea-borrar").hidden = !tarea;
    document.getElementById("modal-tarea").showModal();
    setTimeout(function () { document.getElementById("tarea-titulo").focus(); }, 30);
  }

  function guardarDesdeModal() {
    var datos = {
      titulo: document.getElementById("tarea-titulo").value.trim(),
      fecha: document.getElementById("tarea-fecha").value,
      hora: document.getElementById("tarea-hora").value,
      tipo: document.getElementById("tarea-tipo").value,
      asignatura: document.getElementById("tarea-asignatura").value.trim(),
      detalle: document.getElementById("tarea-detalle").value.trim(),
    };
    if (!datos.titulo || !datos.fecha) return;

    if (editando) {
      var t = J.datos.tareas.find(function (x) { return x.id === editando; });
      Object.assign(t, datos);
      J.aviso("Tarea actualizada");
    } else {
      var repetir = { "0": 1, "1": 4, "2": 12 }[document.getElementById("tarea-repetir").value];
      for (var i = 0; i < repetir; i++) {
        J.datos.tareas.push(Object.assign({}, datos, {
          id: J.uid(),
          fecha: J.isoFecha(J.sumarDias(J.deIso(datos.fecha), i * 7)),
          hecha: false,
        }));
      }
      J.aviso(repetir > 1 ? "Tarea añadida durante " + repetir + " semanas" : "Tarea añadida");
      lunes = J.lunesDe(J.deIso(datos.fecha));
    }
    J.guardar();
    J.refrescar();
  }

  /* Clics en cualquier tarea de la app (agenda o inicio) */
  function manejarClic(e) {
    var btn = e.target.closest("[data-accion]");
    if (!btn) return;
    var accion = btn.getAttribute("data-accion");
    if (accion === "anadir") { abrirModal(null, btn.getAttribute("data-fecha")); return; }
    var li = btn.closest(".tarea");
    if (!li) return;
    var t = J.datos.tareas.find(function (x) { return x.id === li.getAttribute("data-id"); });
    if (!t) return;
    if (accion === "alternar") {
      t.hecha = !t.hecha;
      J.guardar();
      J.refrescar();
    } else if (accion === "editar") {
      abrirModal(t);
    }
  }

  function iniciar() {
    rellenarTipos();
    document.getElementById("semana-anterior").addEventListener("click", function () { lunes = J.sumarDias(lunes, -7); pintar(); });
    document.getElementById("semana-siguiente").addEventListener("click", function () { lunes = J.sumarDias(lunes, 7); pintar(); });
    document.getElementById("semana-hoy").addEventListener("click", function () { lunes = J.lunesDe(new Date()); pintar(); });
    document.getElementById("filtro-tipo").addEventListener("change", pintar);
    document.getElementById("boton-nueva-tarea").addEventListener("click", function () { abrirModal(null); });
    document.addEventListener("click", function (e) {
      if (e.target.closest("#semana, #vista-jarvis .lista-tareas")) manejarClic(e);
    });

    var form = document.getElementById("form-tarea");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      guardarDesdeModal();
      document.getElementById("modal-tarea").close();
    });
    document.getElementById("tarea-borrar").addEventListener("click", function () {
      if (!editando || !confirm("¿Borrar esta tarea?")) return;
      J.datos.tareas = J.datos.tareas.filter(function (x) { return x.id !== editando; });
      J.guardar();
      document.getElementById("modal-tarea").close();
      J.aviso("Tarea borrada");
      J.refrescar();
    });
    pintar();
  }

  return { iniciar: iniciar, pintar: pintar, nueva: function () { abrirModal(null); }, htmlTarea: htmlTarea, ordenar: ordenar };
})();
