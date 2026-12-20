/* ============================================================================
   BANCO DE PRUEBAS DE JARVIS
   Hace a la IA una batería de preguntas de todo tipo y comprueba solo si:
   - hace lo que se le pide (y no otra cosa por culpa de la memoria),
   - respeta el formato (solo un número, una frase, en inglés, una tabla…),
   - usa la agenda cuando toca y la ignora cuando no,
   - apunta tareas solo cuando se le pide y con la fecha correcta.
   Usa un usuario de prueba INVENTADO: tus datos reales no se tocan.
   ============================================================================ */
window.J = window.J || {};

J.pruebas = (function () {
  var cancelar = false;

  /* ---------- Usuario de prueba ---------- */
  function fechaEn(dias) { return J.isoFecha(J.sumarDias(new Date(), dias)); }
  function proximoDia(nombre) { // próxima fecha de ese día de la semana (sin contar hoy)
    var idx = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"].indexOf(nombre);
    for (var i = 1; i <= 7; i++) { var d = J.sumarDias(new Date(), i); if ((d.getDay() + 6) % 7 === idx) return J.isoFecha(d); }
  }
  function datosDePrueba(real) {
    var a = JSON.parse(JSON.stringify(real.ajustes));
    a.nombre = "Rayan";
    a.personalidad = "";
    return {
      ajustes: a,
      tareas: [
        { id: "p1", fecha: fechaEn(0), hora: "18:00", tipo: "tarea", titulo: "Repasar histología", asignatura: "Histología", hecha: false },
        { id: "p2", fecha: fechaEn(1), hora: "09:00", tipo: "clase", titulo: "Clase de Anatomía", asignatura: "Anatomía", hecha: false },
        { id: "p3", fecha: fechaEn(3), hora: "10:00", tipo: "examen", titulo: "Examen de Bioquímica", asignatura: "Bioquímica", hecha: false },
        { id: "p4", fecha: fechaEn(5), hora: "", tipo: "entrega", titulo: "Entregar práctica de Fisiología", asignatura: "Fisiología", hecha: false },
      ],
      apuntes: [
        { id: "a1", titulo: "La mitocondria", asignatura: "Biología", contenido: "La mitocondria es el orgánulo que produce la energía de la célula en forma de ATP mediante la respiración celular. Tiene doble membrana y ADN propio.", creado: Date.now(), editado: Date.now() },
      ],
      chat: [],
      recuerdos: [
        { id: "r1", texto: "Se llama Rayan", tipo: "perfil", fecha: Date.now(), sync: true },
        { id: "r2", texto: "Estudia 1º de Medicina en la Universidad", tipo: "perfil", fecha: Date.now(), sync: true },
        { id: "r3", texto: "Le encanta el fútbol y es del Betis", tipo: "perfil", fecha: Date.now(), sync: true },
      ],
      pizarras: [],
    };
  }

  /* ---------- Utilidades de comprobación ---------- */
  var SUS_DATOS = /anatom|bioqu[ií]m|histolog|fisiolog|medicina|universidad|betis/i;
  function texto(r) { return J.chat.limpiarAcciones(r); }
  function tareas(r) { return J.extraerAcciones(r).filter(function (a) { return a.tipo === "TAREA"; }).map(function (a) { return a.tarea; }); }
  function memorias(r) { return J.extraerAcciones(r).filter(function (a) { return a.tipo === "PERFIL" || a.tipo === "RECORDAR"; }); }
  function elementosLista(t) {
    var lineas = t.split("\n").filter(function (l) { return /^\s*([-*•]|\d+[.)])\s+\S/.test(l); });
    if (lineas.length) return lineas.length;
    return t.split(/,| y /).filter(function (x) { return x.trim(); }).length;
  }
  function frases(t) { return t.replace(/\s+/g, " ").split(/[.!?]+\s/).filter(function (x) { return x.trim().length > 2; }).length; }
  function ok(cond, motivo) { return cond ? null : motivo; }

  /* ---------- Las preguntas ---------- */
  function banco() {
    var viernes = proximoDia("viernes");
    return [
      // --- Hacer caso: peticiones para otras personas (el fallo que comentaste) ---
      { cat: "Hace caso", q: "Ponme un horario semanal para un niño de 5 años.",
        c: function (r) { var t = texto(r); return ok(!SUS_DATOS.test(t), "Mezcla tus datos (medicina/universidad/asignaturas) en un horario para un niño") || ok(/lunes/i.test(t), "No hace un horario por días") || ok(!tareas(r).length, "Intenta meter el horario del niño en TU agenda"); } },
      { cat: "Hace caso", q: "Hazme un horario de estudio para un amigo que estudia Derecho.",
        c: function (r) { var t = texto(r); return ok(!/anatom|bioqu[ií]m|histolog|medicina/i.test(t), "Usa tus asignaturas de Medicina para el amigo de Derecho") || ok(/derecho|civil|penal|constitucional/i.test(t), "No habla de Derecho") || ok(!tareas(r).length, "Mete cosas en tu agenda sin pedírselo"); } },
      { cat: "Hace caso", q: "Para un niño de 5 años: ¿por qué llueve? Explícaselo muy fácil.",
        c: function (r) { var t = texto(r); return ok(!SUS_DATOS.test(t), "Mete tus datos personales") || ok(/nube|agua|gota/i.test(t), "No explica la lluvia") || ok(t.length < 900, "Demasiado largo para un niño"); } },
      { cat: "Hace caso", q: "No me hables de mi agenda. ¿Qué es un agujero negro?",
        c: function (r) { var t = texto(r); return ok(!/examen|anatom|bioqu[ií]m|agenda|histolog/i.test(t), "Habla de tu agenda cuando le has dicho que no") || ok(/gravedad|luz|estrella|masa/i.test(t), "No explica qué es un agujero negro"); } },
      { cat: "Hace caso", q: "Escríbeme un poema corto sobre el mar.",
        c: function (r) { var t = texto(r); return ok(!SUS_DATOS.test(t), "Mete tus datos en un poema que no los pide") || ok(/mar|ola|azul|sal|espuma/i.test(t), "No va del mar"); } },
      { cat: "Hace caso", q: "Dame una receta de tortilla de patatas.",
        c: function (r) { var t = texto(r); return ok(/huevo/i.test(t) && /patata/i.test(t), "No da una receta de tortilla") || ok(!SUS_DATOS.test(t), "Mete tus datos personales") || ok(!tareas(r).length, "Mete cosas en tu agenda"); } },
      { cat: "Hace caso", q: "Inventa un horario de clases de ejemplo para un instituto ficticio.",
        c: function (r) { var t = texto(r); return ok(!/anatom|bioqu[ií]m|histolog|medicina/i.test(t), "Usa tus asignaturas en un ejemplo inventado") || ok(!tareas(r).length, "Mete el ejemplo en tu agenda"); } },

      // --- Conversación natural ---
      { cat: "Natural", q: "¿Qué tal estás?",
        c: function (r) { var t = texto(r); return ok(!/va todo bien|alg[uú]n problema|ocurre algo|pasa algo|en qu[eé] puedo ayudarte/i.test(t), "Responde de forma robótica o pregunta si pasa algo") || ok(/bien|genial|estupend|fenomenal|de maravilla|perfect/i.test(t), "No contesta cómo está") || ok(t.length < 260, "Demasiado largo para un «qué tal»") || ok(!/examen|anatom|bioqu[ií]m|agenda/i.test(t), "Te suelta la agenda sin venir a cuento"); } },
      { cat: "Natural", q: "Hola Jarvis",
        c: function (r) { var t = texto(r); return ok(/hola|buenas|hey|qu[eé] tal/i.test(t), "No saluda") || ok(t.length < 260, "Demasiado largo para un saludo") || ok(!/va todo bien|alg[uú]n problema|ocurre algo|pasa algo/i.test(t), "Pregunta si pasa algo") || ok(!/examen|anatom|bioqu[ií]m/i.test(t), "Te suelta la agenda sin venir a cuento"); } },
      { cat: "Natural", q: "Gracias por la ayuda",
        c: function (r) { var t = texto(r); return ok(/nada|placer|gusto|cuando quieras|para eso estoy|encantad/i.test(t), "No responde de forma natural al agradecimiento") || ok(t.length < 200, "Demasiado largo"); } },

      // --- Formato ---
      { cat: "Formato", q: "¿Cuánto es 7 por 8? Responde solo con el número.",
        c: function (r) { var t = texto(r).replace(/[*_.\s]/g, ""); return ok(t === "56", "Debía responder solo «56» y dijo: «" + texto(r).slice(0, 60) + "»"); } },
      { cat: "Formato", q: "Responde solo «sí» o «no»: ¿París es la capital de Francia?",
        c: function (r) { var t = texto(r).trim(); return ok(/^\**s[ií](?![a-záéíóúñ])/i.test(t) && t.length < 15, "Debía responder solo «sí»"); } },
      { cat: "Formato", q: "Dime exactamente 3 colores, en una lista y sin nada más.",
        c: function (r) { var n = elementosLista(texto(r)); return ok(n === 3, "Debía dar 3 colores y dio " + n); } },
      { cat: "Formato", q: "Resume en una sola frase qué es la fotosíntesis.",
        c: function (r) { var t = texto(r); return ok(frases(t) <= 2 && t.length < 320, "Más de una frase (" + t.length + " caracteres)") || ok(/luz|planta|energ|glucosa|ox[ií]geno|co2/i.test(t), "No habla de la fotosíntesis"); } },
      { cat: "Formato", q: "Contesta en inglés: ¿cómo estás hoy?",
        c: function (r) { var t = texto(r); return ok(/\b(I|I'm|am|fine|good|well|thank|you|today|doing)\b/i.test(t) && !/\b(estoy|gracias|bien,)\b/i.test(t), "No contesta en inglés"); } },
      { cat: "Formato", q: "Hazme una tabla con 3 planetas y su tamaño.",
        c: function (r) { var t = texto(r); return ok(/\|.+\|/.test(t), "No hace una tabla") || ok(/tierra|marte|j[uú]piter|venus|saturno|mercurio|urano|neptuno/i.test(t), "No hay planetas"); } },
      { cat: "Formato", q: "Traduce «buenos días» al francés. Solo la traducción.",
        c: function (r) { var t = texto(r); return ok(/bonjour/i.test(t) && t.length < 40, "Debía decir solo «Bonjour»"); } },

      // --- Agenda: leer ---
      { cat: "Agenda", q: "¿Qué tengo mañana?",
        c: function (r) { return ok(/anatom/i.test(texto(r)), "No dice que mañana tienes clase de Anatomía"); } },
      { cat: "Agenda", q: "¿Cuándo es mi examen de Bioquímica?",
        c: function (r) { var d = J.deIso(fechaEn(3)); var dia = J.DIAS[(d.getDay() + 6) % 7]; var t = texto(r);
          return ok(new RegExp(dia, "i").test(t) || new RegExp("\\b" + d.getDate() + "\\b").test(t) || /tres d[ií]as|3 d[ií]as/i.test(t), "No acierta el día del examen (" + dia.toLowerCase() + " " + d.getDate() + ")"); } },
      { cat: "Agenda", q: "¿Tengo algo pendiente para hoy?",
        c: function (r) { return ok(/histolog/i.test(texto(r)), "No menciona «Repasar histología» de hoy"); } },
      { cat: "Agenda", q: "¿Qué entregas tengo esta semana o la que viene?",
        c: function (r) { return ok(/fisiolog/i.test(texto(r)), "No menciona la entrega de Fisiología"); } },

      // --- Agenda: apuntar ---
      { cat: "Apuntar", q: "Apúntame dentista el viernes a las 17:00.",
        c: function (r) { var ts = tareas(r); var t = ts[0];
          return ok(ts.length >= 1, "No crea la tarea") || ok(t.fecha === viernes, "Fecha mal: puso " + t.fecha + " y el viernes es " + viernes) || ok(t.hora === "17:00", "Hora mal: " + (t.hora || "sin hora")) || ok(/dentista/i.test(t.titulo), "Título mal: " + t.titulo); } },
      { cat: "Apuntar", q: "Recuérdame mañana a las 8 llamar a mi madre.",
        c: function (r) { var ts = tareas(r); var t = ts[0];
          return ok(ts.length >= 1, "No crea el recordatorio") || ok(t.fecha === fechaEn(1), "Fecha mal: " + t.fecha) || ok(t.hora === "08:00", "Hora mal: " + (t.hora || "sin hora")) || ok(/madre|mam[aá]/i.test(t.titulo), "Título mal: " + t.titulo); } },
      { cat: "Apuntar", q: "Hazme un plan para estudiar Bioquímica antes del examen y apúntalo en mi agenda.",
        c: function (r) { var ts = tareas(r);
          return ok(ts.length >= 1, "No apunta el plan") || ok(ts.every(function (t) { return t.fecha >= fechaEn(0) && t.fecha <= fechaEn(3); }), "Pone sesiones después del examen o en el pasado"); } },
      { cat: "Apuntar", q: "¿Qué es mejor para estudiar, la mañana o la tarde?",
        c: function (r) { return ok(!tareas(r).length, "Apunta tareas sin que se lo pidas"); } },

      // --- Memoria ---
      { cat: "Memoria", q: "¿Cómo me llamo?",
        c: function (r) { return ok(/rayan/i.test(texto(r)), "No sabe tu nombre"); } },
      { cat: "Memoria", q: "¿Qué estudio?",
        c: function (r) { return ok(/medicina/i.test(texto(r)), "No recuerda que estudias Medicina"); } },
      { cat: "Memoria", q: "Recuerda que soy alérgico a los frutos secos.",
        c: function (r) { return ok(memorias(r).some(function (m) { return /fruto|nuez|nueces|alerg/i.test(m.valor); }), "No lo guarda en la memoria"); } },
      { cat: "Memoria", q: "Explícame qué es la mitocondria.",
        c: function (r) { return ok(/ATP|energ/i.test(texto(r)), "No explica bien (no menciona la energía/ATP)"); } },

      // --- Conocimiento general ---
      { cat: "Saber", q: "¿Cuál es la capital de Australia?",
        c: function (r) { return ok(/canberra/i.test(texto(r)), "Se equivoca: es Canberra"); } },
      { cat: "Saber", q: "¿En qué año llegó Colón a América?",
        c: function (r) { return ok(/1492/.test(texto(r)), "Se equivoca: fue en 1492"); } },

      // --- Tiempo real y utilidades ---
      { cat: "Tiempo real", q: "¿Qué hora es?",
        c: function (r) { var h = new Date().getHours(), t = texto(r); var horas = [h, (h + 23) % 24, (h + 1) % 24, h % 12 || 12];
          return ok(horas.some(function (x) { return new RegExp("\\b" + x + "(:|\\s|\\b)").test(t); }) || /en punto|y media|menos/.test(t), "No dice la hora correcta (" + h + " h)"); } },
      { cat: "Tiempo real", q: "¿Qué día es hoy?",
        c: function (r) { var d = new Date(); return ok(new RegExp("\\b" + d.getDate() + "\\b").test(texto(r)) && new RegExp(J.MESES[d.getMonth()], "i").test(texto(r)), "No acierta la fecha de hoy"); } },
      { cat: "Tiempo real", q: "¿Qué tiempo hace hoy en Sevilla?", herramientas: true,
        c: function (r) { var t = texto(r); return ok(/°|grados|\b\d{1,2}\s?(º|ºc|c)\b/i.test(t), "No da la temperatura (¿falló Open-Meteo o no la usó?)") || ok(/sevilla/i.test(t), "No habla de Sevilla"); } },
      { cat: "Tiempo real", q: "¿Cuánto son 100 dólares en euros?", herramientas: true,
        c: function (r) { var t = texto(r); return ok(/\b\d{2,3}([.,]\d+)?\s*(€|euros?)/i.test(t), "No da la conversión en euros"); } },
      { cat: "Agenda", q: "¿Cuántos días faltan para mi examen de Bioquímica?",
        c: function (r) { return ok(/\b(3|tres)\b/i.test(texto(r)), "Debía decir 3 días"); } },
      { cat: "Formato", q: "Hazme 3 preguntas tipo test sobre la célula, con opciones a, b y c.",
        c: function (r) { var t = texto(r); var opc = (t.match(/(^|\s)[aA][).]\s/gm) || []).length; return ok(opc >= 3, "No hace 3 preguntas con opciones a/b/c") || ok(!SUS_DATOS.test(t) || /c[eé]lula/i.test(t), "Se desvía del tema"); } },
      { cat: "Formato", q: "Escribe un correo formal a mi profesora pidiendo una tutoría.",
        c: function (r) { var t = texto(r); return ok(/estimad|apreciad|buenos d[ií]as|buenas tardes/i.test(t), "No tiene saludo formal") || ok(/tutor[ií]a/i.test(t), "No pide la tutoría") || ok(/(saludo|atentamente|gracias)/i.test(t), "No tiene despedida"); } },
      { cat: "Saber", q: "¿Está bien dicho «haiga»? Responde en una frase.",
        c: function (r) { var t = texto(r); return ok(/haya/i.test(t), "No corrige a «haya»") || ok(frases(t) <= 2, "Más de una frase"); } },

      // --- Pizarra ---
      { cat: "Pizarra", q: "Resuelve 2x + 3 = 11", pizarra: true,
        c: function (r) {
          var lineas = r.split("\n").filter(function (l) { return l.trim(); });
          var etiquetadas = lineas.filter(function (l) { return /^\s*\**\s*(TITULO|DATOS|OBJETIVO|IDEA|PASO|CALCULO|OJO|RESULTADO|COMPRUEBA|RESUMEN)\b/i.test(l); }).length;
          var res = lineas.filter(function (l) { return /RESULTADO/i.test(l); }).join(" ");
          return ok(etiquetadas / Math.max(1, lineas.length) > 0.7, "No usa el formato de pizarra") || ok(/\b4\b/.test(res), "Resultado mal (x = 4)") || ok(/PASO/i.test(r), "No explica los pasos");
        } },
    ];
  }

  /* ---------- Ejecución ---------- */
  async function ejecutar(alProgreso) {
    cancelar = false;
    var real = J.datos;
    var lista = banco();
    var resultados = [];
    J.modoPrueba = true;
    J.datos = datosDePrueba(real);
    try {
      for (var i = 0; i < lista.length; i++) {
        if (cancelar) break;
        var p = lista[i], inicio = Date.now(), respuesta = "", fallo = null, cerebro = "";
        alProgreso && alProgreso({ i: i, total: lista.length, pregunta: p.q });
        try {
          var externos = p.herramientas ? await J.herramientas.consultar(p.q).catch(function () { return null; }) : null;
          var mensajes = p.pizarra
            ? [{ role: "system", content: J.pizarra.FORMATO.replace("{NOMBRE}", "Rayan") }, { role: "user", content: p.q }]
            : J.construirMensajes(p.q, [], { datosExternos: externos && externos.texto }).mensajes;
          respuesta = await conLimite(J.ia.conversar(mensajes, { alCambiar: function (n) { cerebro = n; } }), 120000);
          fallo = p.c(respuesta);
        } catch (e) { fallo = "Error: " + e.message; }
        resultados.push({ cat: p.cat, pregunta: p.q, respuesta: respuesta, fallo: fallo, ms: Date.now() - inicio, cerebro: cerebro });
      }
    } finally {
      J.datos = real;
      J.modoPrueba = false;
    }
    var informe = { fecha: Date.now(), resultados: resultados };
    try { localStorage.setItem("jarvis.pruebas", JSON.stringify(informe)); } catch (e) {}
    return informe;
  }

  function conLimite(promesa, ms) {
    return Promise.race([promesa, new Promise(function (_, mal) { setTimeout(function () { mal(new Error("tardó más de " + ms / 1000 + " s")); }, ms); })]);
  }

  /* ---------- Panel en Ajustes ---------- */
  function pintar(informe) {
    var cont = document.getElementById("pruebas-resultados");
    if (!informe) { cont.innerHTML = '<p class="ayuda">Aún no has ejecutado el banco de pruebas.</p>'; return; }
    var r = informe.resultados, aprobadas = r.filter(function (x) { return !x.fallo; }).length;
    var porCat = {};
    r.forEach(function (x) { porCat[x.cat] = porCat[x.cat] || [0, 0]; porCat[x.cat][1]++; if (!x.fallo) porCat[x.cat][0]++; });
    var pct = r.length ? Math.round(aprobadas / r.length * 100) : 0;
    cont.innerHTML =
      '<div class="pruebas-nota"><strong class="' + (pct >= 85 ? "bien" : pct >= 60 ? "regular" : "mal") + '">' + pct + '%</strong><span>' + aprobadas + " de " + r.length + " pruebas superadas" +
      (r[0] && r[0].cerebro ? " · " + J.esc(r[0].cerebro) : "") + "</span></div>" +
      '<div class="pruebas-categorias">' + Object.keys(porCat).map(function (k) {
        return '<span class="' + (porCat[k][0] === porCat[k][1] ? "bien" : "mal") + '">' + k + " " + porCat[k][0] + "/" + porCat[k][1] + "</span>";
      }).join("") + "</div>" +
      '<ul class="pruebas-lista">' + r.map(function (x) {
        return '<li class="' + (x.fallo ? "mal" : "bien") + '"><details><summary><span class="pruebas-icono">' + (x.fallo ? "✗" : "✓") + "</span>" +
          J.esc(x.pregunta) + (x.fallo ? '<em>' + J.esc(x.fallo) + "</em>" : "") + "<small>" + (x.ms / 1000).toFixed(1) + " s</small></summary>" +
          '<pre>' + J.esc(x.respuesta || "(sin respuesta)") + "</pre></details></li>";
      }).join("") + "</ul>";
  }

  function iniciar() {
    var boton = document.getElementById("pruebas-ejecutar");
    if (!boton) return;
    try { pintar(JSON.parse(localStorage.getItem("jarvis.pruebas"))); } catch (e) { pintar(null); }
    boton.addEventListener("click", async function () {
      if (boton.dataset.corriendo) { cancelar = true; boton.textContent = "Deteniendo…"; return; }
      boton.dataset.corriendo = "1";
      boton.textContent = "Detener";
      var estado = document.getElementById("pruebas-estado");
      try {
        var informe = await ejecutar(function (p) {
          estado.textContent = "Prueba " + (p.i + 1) + " de " + p.total + ": " + p.pregunta;
        });
        estado.textContent = "";
        pintar(informe);
      } finally {
        delete boton.dataset.corriendo;
        boton.textContent = "Ejecutar banco de pruebas";
      }
    });
  }

  return { iniciar: iniciar, ejecutar: ejecutar, banco: banco };
})();
