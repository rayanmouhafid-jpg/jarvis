/* ============================================================================
   CONVERSACIÓN CON JARVIS
   - Personalidad tipo J.A.R.V.I.S. (Iron Man), en español.
   - En cada mensaje consulta su memoria infinita y tu agenda.
   - Puede actuar solo: recordar cosas, apuntar tareas y abrir la pizarra.
   - Conversación infinita: lo antiguo se resume y pasa a la memoria.
   ============================================================================ */
window.J = window.J || {};

/* ---------- utilidades de interfaz compartidas ---------- */
J.burbuja = function (contenedor, rol, texto) {
  var el = document.createElement("div");
  el.className = "mensaje " + (rol === "user" ? "mensaje-usuario" : "mensaje-jarvis");
  el.innerHTML =
    (rol === "user" ? "" : '<span class="mensaje-firma">J.A.R.V.I.S.</span>') +
    '<div class="mensaje-cuerpo md"></div>';
  var cuerpo = el.querySelector(".mensaje-cuerpo");
  if (texto != null) cuerpo.innerHTML = rol === "user" ? J.esc(texto).replace(/\n/g, "<br>") : J.markdown(J.chat.limpiarAcciones(texto));
  contenedor.appendChild(el);
  contenedor.scrollTop = contenedor.scrollHeight;
  return {
    el: el,
    escribiendo: function () { cuerpo.innerHTML = '<span class="pensando"><i></i><i></i><i></i></span>'; },
    poner: function (t) {
      var abajo = contenedor.scrollHeight - contenedor.scrollTop - contenedor.clientHeight < 120;
      cuerpo.innerHTML = J.markdown(J.chat.limpiarAcciones(t));
      if (abajo) contenedor.scrollTop = contenedor.scrollHeight;
    },
    nota: function (html) {
      var n = document.createElement("div");
      n.className = "mensaje-nota";
      n.innerHTML = html;
      el.appendChild(n);
    },
    error: function (t) { el.classList.add("mensaje-error"); cuerpo.textContent = t; },
  };
};

J.autoAltura = function (ta) {
  ta.addEventListener("input", function () {
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
  });
};

/* ---------- instrucciones del cerebro ---------- */
J.agendaTexto = function (dias) {
  var hoy = J.hoyIso(), limite = J.isoFecha(J.sumarDias(new Date(), dias || 21));
  var proximas = J.datos.tareas
    .filter(function (t) { return t.fecha >= hoy && t.fecha <= limite; })
    .sort(function (a, b) { return (a.fecha + (a.hora || "")).localeCompare(b.fecha + (b.hora || "")); })
    .slice(0, 60)
    .map(function (t) {
      return "- " + J.fechaLarga(t.fecha) + (t.hora ? " " + t.hora : "") + " · " +
        (J.TIPOS[t.tipo] ? J.TIPOS[t.tipo].nombre : t.tipo) + ": " + t.titulo +
        (t.asignatura ? " (" + t.asignatura + ")" : "") + (t.hecha ? " [HECHO]" : "");
    });
  return proximas.length ? proximas.join("\n") : "(vacía)";
};

/* ---------- ¿Qué pide el usuario? (para no meter contexto que no toca) ---------- */
J.intencion = function (texto) {
  var t = J.memoria.normalizar(texto || "");
  // Pide algo para otra persona, un ejemplo o algo inventado
  var ajena = /\b(un|una|otro|otra) (nino|nina|chico|chica|bebe|alumno|alumna|estudiante|persona|amigo|amiga|adulto|anciano|abuelo|abuela|familia)\b|\bde (\d+|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) anos\b|\bpara (mi|un|una) (hermano|hermana|hijo|hija|primo|prima|amigo|amiga|madre|padre|novia|novio|sobrino|sobrina|companero|companera)\b|\b(ejemplo|ficticio|ficticia|inventad[oa]|imaginari[oa]|hipotetic[oa]|generico|generica|cualquiera)\b/.test(t);
  // Pide expresamente apuntar algo en SU agenda
  var anadir = /\b(apunta|apuntame|apuntalo|apuntala|apuntalos|anota|anotame|anotalo|anade|anademe|anadelo|agrega|agregame|mete|meteme|metelo|programa|programame|recuerdame|recordarme|avisame)\b|\b(en|a) (mi|la) (agenda|calendario)\b|\bcrea(me)? (una |un )?(tarea|recordatorio|evento|cita)\b|\bguarda(lo|la|los)? en\b/.test(t);
  // Habla de SU agenda / su tiempo
  var propia = /\b(mi|mis|me|tengo|yo|mio|mia|organizame|planificame|hazme|dime|ponme|recuerdame|apuntame)\b/.test(t);
  var tiempo = /\b(agenda|horario|semana|hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|examen|examenes|clase|clases|tarea|tareas|deberes|entrega|entregas|pendiente|pendientes|planifica|planificame|organiza|organizame|plan|cuando|calendario|cita|libre)\b/.test(t);
  var agenda = anadir || (!ajena && tiempo && (propia || /\bque (hay|toca)\b/.test(t)));
  return { ajena: ajena, anadir: anadir, agenda: agenda, personal: !ajena };
};

/* Próximos 14 días con su fecha: así la IA no se equivoca calculando «el viernes» */
J.calendarioTexto = function () {
  var hoy = new Date(), l = [];
  for (var i = 0; i < 14; i++) {
    var d = J.sumarDias(hoy, i);
    l.push((i === 0 ? "hoy " : i === 1 ? "mañana " : "") + J.DIAS[(d.getDay() + 6) % 7].toLowerCase() + " " + d.getDate() + " de " + J.MESES[d.getMonth()] + " = " + J.isoFecha(d));
  }
  return l.join("\n");
};

J.instrucciones = function (consulta, op) {
  op = op || {};
  var aj = J.datos.ajustes, hoy = new Date();
  var nombre = aj.nombre || "señor";
  var intencion = op.intencion || J.intencion(consulta);
  var conAgenda = op.agenda !== false && intencion.agenda;
  var p = [
    "Eres J.A.R.V.I.S., el asistente personal de " + nombre + ", inspirado en el JARVIS de Iron Man: listo, cercano, con buen humor y muy resolutivo.",
    "Hablas en español de España como una persona normal y simpática, no como un robot ni como un mayordomo rígido: tuteas, usas frases naturales y no repites «señor» en cada respuesta.",
    "Por defecto, respuestas breves (se leen en voz alta). Si te piden detalle, una explicación, una tabla o un horario, dalo completo y bien ordenado (listas, **negritas**, tablas en Markdown).",
    "CONVERSACIÓN NATURAL: si te saluda, te pregunta qué tal estás, te da las gracias o charla, contesta como lo haría un buen amigo, con calidez y en una o dos frases (por ejemplo, a «¿qué tal estás?»: «¡Muy bien, gracias por preguntar! ¿Y tú qué tal el día?»). Un saludo NO es un problema: no preguntes si va todo bien ni ofrezcas ayuda de forma robótica.",
    "Hoy es " + J.fechaLarga(J.hoyIso()) + " de " + hoy.getFullYear() + ", son las " + String(hoy.getHours()).padStart(2, "0") + ":" + String(hoy.getMinutes()).padStart(2, "0") + ".",
  ];
  if (aj.personalidad) p.push("Preferencias del usuario sobre tu forma de ser: " + aj.personalidad);

  // Contexto de fondo: solo si la petición va de él/ella
  var fondo = [];
  if (conAgenda) fondo.push("Su agenda (próximas 3 semanas):\n" + J.agendaTexto(21));
  var mem = J.memoria.contexto(consulta || "", { personal: intencion.personal });
  if (mem) fondo.push(mem);
  if (op.datosExternos) {
    p.push("=== DATOS EN TIEMPO REAL (consultados ahora mismo en internet; son fiables, úsalos para responder y no digas que no tienes acceso) ===\n" + op.datosExternos + "\n=== FIN DE LOS DATOS ===");
  }
  if (fondo.length) {
    p.push("=== CONTEXTO DE FONDO (úsalo SOLO si la petición trata sobre el usuario y le sirve; si no, ignóralo) ===\n" + fondo.join("\n\n") + "\n=== FIN DEL CONTEXTO ===");
  }

  if (op.acciones !== false) {
    p.push(
      "ACCIONES (etiquetas que la app ejecuta; el usuario no las ve). Escríbelas al FINAL, cada una en su línea, y SOLO cuando corresponda:\n" +
      "[[TAREA: AAAA-MM-DD | HH:MM | tipo | título | asignatura]] → SOLO si el usuario pide apuntar/añadir/recordar algo en SU agenda. tipo = clase, tarea, examen, entrega, estudio o personal. Deja HH:MM o asignatura vacíos si no aplica. Una etiqueta por cada cosa.\n" +
      "[[PERFIL: dato]] → cuando el usuario te cuente algo duradero sobre SÍ MISMO (estudios, gustos, metas, alergias…).\n" +
      "[[RECORDAR: hecho]] → cuando te pida que recuerdes algo.\n" +
      "[[PIZARRA: pregunta]] → si te pide resolver un ejercicio paso a paso.\n" +
      "Fechas: usa esta tabla, no calcules:\n" + J.calendarioTexto()
    );
  }

  p.push(
    "REGLAS DE ORO (las más importantes):\n" +
    "1. Haz EXACTAMENTE lo que pide su ÚLTIMO mensaje. Su petición manda sobre tu memoria, su agenda y la conversación anterior.\n" +
    (intencion.ajena
      ? "2. Esta petición es para OTRA persona, un ejemplo o algo inventado: NO uses sus datos personales, su carrera ni su agenda. Créalo desde cero para quien te diga.\n"
      : "2. Usa sus datos y su agenda solo cuando la pregunta trate de él/ella.\n") +
    "3. Respeta al pie de la letra el formato pedido: «solo el número», «en una frase», «en inglés», «una tabla», «3 cosas», etc. Sin añadidos.\n" +
    (intencion.anadir
      ? "4. Ha pedido apuntar algo: añade las etiquetas [[TAREA: …]] necesarias y confírmalo en una frase.\n"
      : "4. NO añadas tareas a su agenda: no lo ha pedido.\n") +
    "5. Pregunta solo si de verdad falta un dato imprescindible para hacer lo que pide; nada de preguntas innecesarias."
  );
  return p.join("\n\n");
};

/* Mensajes completos que se envían al cerebro para una pregunta */
J.construirMensajes = function (pregunta, historial, op) {
  op = op || {};
  var intencion = J.intencion(pregunta);
  var previos = (historial || []).slice(-12).map(function (m) {
    return { role: m.rol, content: m.rol === "assistant" ? J.chat.limpiarAcciones(m.contenido) : m.contenido };
  });
  return {
    intencion: intencion,
    mensajes: [{ role: "system", content: J.instrucciones(pregunta, { agenda: op.agenda, intencion: intencion, datosExternos: op.datosExternos }) }]
      .concat(previos)
      .concat([{ role: "user", content: pregunta }]),
  };
};

/* Lee las etiquetas de acción de una respuesta (sin ejecutarlas) */
J.extraerAcciones = function (respuesta) {
  var re = /\[\[\s*(PERFIL|RECORDAR|TAREA|PIZARRA)\s*:([^\]]*)\]\]/gi, m, lista = [];
  while ((m = re.exec(respuesta || ""))) {
    var tipo = m[1].toUpperCase(), valor = m[2].trim();
    if (tipo !== "TAREA") { if (valor) lista.push({ tipo: tipo, valor: valor }); continue; }
    var c = valor.split("|").map(function (x) { return x.trim(); });
    var fecha = c[0] || "", d;
    if ((d = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(fecha))) fecha = d[3] + "-" + d[2].padStart(2, "0") + "-" + d[1].padStart(2, "0");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) continue;
    var hora = (c[1] || "").replace(/h$/i, "");
    hora = /^\d{1,2}:\d{2}$/.test(hora) ? hora.padStart(5, "0") : /^\d{1,2}$/.test(hora) ? hora.padStart(2, "0") + ":00" : "";
    var tipoT = (c[2] || "").toLowerCase();
    var titulo = c[3] || (!J.TIPOS[tipoT] ? c[2] : "") || "";
    if (!titulo) continue;
    lista.push({ tipo: "TAREA", tarea: { fecha: fecha, hora: hora, tipo: J.TIPOS[tipoT] ? tipoT : "tarea", titulo: titulo, asignatura: c[4] || "" } });
  }
  return lista;
};

J.chat = (function () {
  var cont, texto, controlador = null;
  var ACCION = /\[\[\s*(PERFIL|RECORDAR|TAREA|PIZARRA)\s*:([^\]]*)\]\]/gi;

  function limpiarAcciones(t) {
    return String(t || "")
      .replace(ACCION, "")
      .replace(/\[\[\s*(PERFIL|RECORDAR|TAREA|PIZARRA)[^\]]*$/i, "") // etiqueta a medio escribir
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  /* Ejecuta las acciones de la respuesta. Las tareas solo se añaden solas si
     el usuario lo pidió; si no, se ofrecen con un botón para confirmar. */
  var propuestas = {};
  function ejecutarAcciones(respuesta, intencion) {
    var hechas = [], ofrecidas = [];
    J.extraerAcciones(respuesta).forEach(function (a) {
      if (a.tipo === "PERFIL" || a.tipo === "RECORDAR") {
        if (J.memoria.recordar(a.valor, a.tipo === "PERFIL" ? "perfil" : "hecho")) hechas.push("🧠 Recordado: " + J.esc(a.valor));
      } else if (a.tipo === "TAREA") {
        if (intencion && intencion.anadir) {
          J.datos.tareas.push(Object.assign({ id: J.uid(), detalle: "", hecha: false }, a.tarea));
          hechas.push("📅 Añadido a tu agenda: " + J.esc(a.tarea.titulo) + " · " + J.fechaCorta(a.tarea.fecha) + (a.tarea.hora ? " " + a.tarea.hora : ""));
        } else {
          ofrecidas.push(a.tarea);
        }
      } else if (a.tipo === "PIZARRA") {
        hechas.push('🧑‍🏫 <button class="enlace" data-abrir-pizarra="' + J.esc(a.valor) + '">Abrir en la pizarra: ' + J.esc(a.valor) + "</button>");
      }
    });
    if (ofrecidas.length) {
      var id = J.uid();
      propuestas[id] = ofrecidas;
      hechas.push("📅 Jarvis propone " + ofrecidas.length + (ofrecidas.length === 1 ? " tarea" : " tareas") + " para tu agenda: " +
        ofrecidas.slice(0, 3).map(function (t) { return J.esc(t.titulo) + " (" + J.fechaCorta(t.fecha) + ")"; }).join(", ") + (ofrecidas.length > 3 ? "…" : "") +
        ' <button class="boton boton-peq" data-aceptar-propuesta="' + id + '">Añadir</button> <button class="enlace" data-descartar-propuesta="' + id + '">No, gracias</button>');
    }
    if (hechas.length) { J.guardar(); J.refrescar(); J.memoria.sincronizar(); }
    return hechas;
  }

  /* Conversación infinita: lo antiguo se resume y se guarda en la memoria */
  var resumiendo = false;
  async function compactar() {
    if (resumiendo || J.datos.chat.length < 44) return;
    resumiendo = true;
    try {
      var viejos = J.datos.chat.slice(0, 24);
      var transcripcion = viejos.map(function (m) { return (m.rol === "user" ? "Usuario" : "Jarvis") + ": " + limpiarAcciones(m.contenido); }).join("\n");
      var resumen = await J.ia.pedir([
        { role: "system", content: "Resumes conversaciones en español para la memoria a largo plazo de un asistente. Máximo 8 viñetas: temas tratados, decisiones, datos del usuario y tareas pendientes. Sin introducciones." },
        { role: "user", content: transcripcion.slice(0, 16000) },
      ]);
      J.memoria.recordar(resumen.replace(/\n+/g, " · ").slice(0, 1500), "resumen");
      J.memoria.guardarResumen("## Resumen\n\n" + resumen + "\n\n## Transcripción\n\n" + transcripcion);
      J.datos.chat = J.datos.chat.slice(24);
      J.guardar();
    } catch (e) { /* se intentará más tarde */ }
    resumiendo = false;
  }

  function marcarConversacion() {
    var c = document.querySelector(".hud-centro");
    if (c) c.classList.toggle("conversando", J.datos.chat.length > 0);
  }

  function pintarHistorial() {
    marcarConversacion();
    cont.innerHTML = "";
    if (!J.datos.chat.length) {
      var n = J.datos.ajustes.nombre;
      J.burbuja(cont, "assistant",
        (n ? "A su servicio, **" + n + "**." : "A su servicio.") + " Todos los sistemas operativos.\n\n" +
        "Puedo **organizar tu agenda**, **explicarte cualquier tema en la pizarra**, repasar tus **apuntes** y recordar todo lo que me cuentes. Pulsa el micrófono y háblame, o escribe.");
    }
    J.datos.chat.slice(-60).forEach(function (m) { J.burbuja(cont, m.rol, m.contenido); });
  }

  async function enviar(pregunta) {
    pregunta = (pregunta || "").trim();
    if (!pregunta || controlador) return;
    texto.value = "";
    texto.style.height = "auto";
    J.voz.callar();

    J.datos.chat.push({ rol: "user", contenido: pregunta, fecha: Date.now() });
    J.guardar();
    marcarConversacion();
    J.burbuja(cont, "user", pregunta);
    var b = J.burbuja(cont, "assistant");
    b.escribiendo();

    var historial = J.datos.chat.slice(0, -1);
    J.nucleo.estado("pensando");
    var externos = null;
    try { externos = await J.herramientas.consultar(pregunta); } catch (e) {}
    var construido = J.construirMensajes(pregunta, historial, { agenda: document.getElementById("chat-usar-agenda").checked, datosExternos: externos && externos.texto });
    var mensajes = construido.mensajes;

    controlador = new AbortController();
    document.body.classList.add("pensando-ia");
    J.nucleo.estado("pensando");
    var respuesta = "";
    try {
      respuesta = await J.ia.conversar(mensajes, {
        senal: controlador.signal,
        alTrozo: function (t) {
          respuesta = t; b.poner(t); J.nucleo.pulso(0.5);
          var limpio = J.voz.limpiar(limpiarAcciones(t));
          subtitulo(limpio.length > 170 ? "…" + limpio.slice(-170) : limpio, "sub-jarvis");
        },
      });
      setTimeout(function () { subtitulo(""); }, 2500);
      J.datos.chat.push({ rol: "assistant", contenido: respuesta, fecha: Date.now() });
      J.guardar();
      var hechas = ejecutarAcciones(respuesta, construido.intencion);
      if (externos) hechas.push("🌐 Datos reales de: " + externos.fuentes.join(", "));
      if (hechas.length) b.nota(hechas.join("<br>"));
      J.nucleo.estado("espera");
      J.voz.hablar(limpiarAcciones(respuesta)).then(function () {
        if (J.datos.ajustes.vozContinua && !controlador) escucharVoz();
      });
      compactar();
    } catch (e) {
      J.nucleo.estado("espera");
      if (e.name === "AbortError") {
        if (respuesta.trim()) { J.datos.chat.push({ rol: "assistant", contenido: respuesta + "\n\n*(interrumpido)*", fecha: Date.now() }); J.guardar(); }
      } else {
        b.error(e.message);
      }
    } finally {
      controlador = null;
      document.body.classList.remove("pensando-ia");
    }
  }

  /* Escucha por voz: tu mensaje aparece en verde mientras hablas */
  var burbujaVoz = null;
  function subtitulo(texto, clase) {
    var el = document.getElementById("subtitulo");
    if (!el) return;
    el.className = "subtitulo " + (clase || "");
    el.textContent = texto || "";
  }
  function escucharVoz() {
    if (J.voz.escuchando()) { J.voz.parar(); return; }
    J.ir("jarvis");
    J.voz.escuchar({
      alParcial: function (t) {
        if (!burbujaVoz) {
          burbujaVoz = document.createElement("div");
          burbujaVoz.className = "mensaje mensaje-usuario mensaje-dictando";
          burbujaVoz.innerHTML = '<div class="mensaje-cuerpo"></div>';
          cont.appendChild(burbujaVoz);
        }
        burbujaVoz.querySelector(".mensaje-cuerpo").textContent = t;
        cont.scrollTop = cont.scrollHeight;
        subtitulo(t, "sub-usuario");
      },
      alFinal: function (t) {
        if (burbujaVoz) { burbujaVoz.remove(); burbujaVoz = null; }
        subtitulo("");
        enviar(t);
      },
      alVacio: function () {
        if (burbujaVoz) { burbujaVoz.remove(); burbujaVoz = null; }
        subtitulo("No te he oído. Pulsa el micrófono y habla cerca.", "sub-aviso");
        setTimeout(function () { subtitulo(""); }, 3500);
      },
      alError: function (msj) {
        if (burbujaVoz) { burbujaVoz.remove(); burbujaVoz = null; }
        subtitulo("");
        var b = J.burbuja(cont, "assistant");
        b.error("🎙 " + msj);
      },
    });
  }

  function iniciar() {
    cont = document.getElementById("chat-mensajes");
    texto = document.getElementById("chat-texto");
    J.autoAltura(texto);
    document.getElementById("chat-form").addEventListener("submit", function (e) { e.preventDefault(); enviar(texto.value); });
    texto.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(texto.value); }
    });
    document.querySelectorAll("[data-hablar]").forEach(function (b) { b.addEventListener("click", escucharVoz); });
    document.getElementById("boton-parar").addEventListener("click", function () {
      if (controlador) controlador.abort();
      J.voz.callar();
      J.voz.parar();
    });
    document.getElementById("chat-limpiar").addEventListener("click", async function () {
      if (!confirm("¿Archivar la conversación? Se resume y se guarda en la memoria de Jarvis.")) return;
      if (J.datos.chat.length > 2) {
        var transcripcion = J.datos.chat.map(function (m) { return (m.rol === "user" ? "Usuario" : "Jarvis") + ": " + limpiarAcciones(m.contenido); }).join("\n");
        J.memoria.guardarResumen("## Transcripción\n\n" + transcripcion);
        J.ia.pedir([
          { role: "system", content: "Resume en español en máximo 6 viñetas esta conversación para la memoria a largo plazo de un asistente." },
          { role: "user", content: transcripcion.slice(0, 16000) },
        ]).then(function (r) { J.memoria.recordar(r.replace(/\n+/g, " · ").slice(0, 1500), "resumen"); }).catch(function () {});
      }
      J.datos.chat = [];
      J.guardar();
      pintarHistorial();
    });
    document.querySelectorAll("[data-sugerencia]").forEach(function (b) {
      b.addEventListener("click", function () { J.ir("jarvis"); enviar(b.getAttribute("data-sugerencia")); });
    });
    document.addEventListener("click", function (e) {
      var acp = e.target.closest("[data-aceptar-propuesta]"), des = e.target.closest("[data-descartar-propuesta]");
      if (acp || des) {
        var pid = (acp || des).getAttribute(acp ? "data-aceptar-propuesta" : "data-descartar-propuesta");
        var nota = (acp || des).closest(".mensaje-nota");
        if (acp && propuestas[pid]) {
          propuestas[pid].forEach(function (t) { J.datos.tareas.push(Object.assign({ id: J.uid(), detalle: "", hecha: false }, t)); });
          J.guardar(); J.refrescar(); J.memoria.sincronizar();
          if (nota) nota.innerHTML = "📅 Añadidas " + propuestas[pid].length + " tareas a tu agenda.";
        } else if (nota) nota.innerHTML = "Vale, no toco tu agenda.";
        delete propuestas[pid];
        return;
      }
      var b = e.target.closest("[data-abrir-pizarra]");
      if (b) { J.ir("pizarra"); J.pizarra.resolver(b.getAttribute("data-abrir-pizarra")); }
    });
    pintarHistorial();
  }

  return {
    iniciar: iniciar,
    pintar: pintarHistorial,
    enviar: enviar,
    escuchar: escucharVoz,
    subtitulo: subtitulo,
    limpiarAcciones: limpiarAcciones,
    enfocar: function () { texto.focus(); },
  };
})();
