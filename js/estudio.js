/* ============================================================================
   ESTUDIO: biblioteca de apuntes + Jarvis como tutor de cada apunte.
   ============================================================================ */
window.J = window.J || {};

J.estudio = (function () {
  var actual = null;       // id del apunte abierto
  var editando = null;     // id del apunte en el editor (null = nuevo)
  var conversaciones = {}; // historial del tutor por apunte (solo esta sesión)
  var controlador = null;

  var ORDENES = {
    explicar: "Explícame este apunte de forma muy fácil, como un buen profesor: idea principal, conceptos clave con ejemplos de la vida real y un truco para recordarlo.",
    resumir: "Hazme un resumen claro y breve de este apunte (máximo 10 puntos), destacando en negrita lo más importante.",
    esquema: "Convierte este apunte en un esquema jerárquico con títulos y viñetas, listo para estudiar.",
    preguntas: "Ponme a prueba: hazme 5 preguntas sobre este apunte, de una en una. Empieza por la primera y espera mi respuesta; luego corrígela, explícame el fallo si lo hay y pasa a la siguiente.",
    tarjetas: "Crea 10 tarjetas de memoria (flashcards) de este apunte con el formato:\n**P:** pregunta\n**R:** respuesta",
  };

  function apunte(id) { return J.datos.apuntes.find(function (a) { return a.id === id; }); }

  function fechaHumana(ms) {
    var d = new Date(ms);
    return d.getDate() + " " + J.MESES[d.getMonth()] + " " + d.getFullYear() + ", " +
      String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function asignaturas() {
    return Array.from(new Set(J.datos.apuntes.map(function (a) { return a.asignatura; }).filter(Boolean))).sort();
  }

  function pintarLista() {
    var busqueda = document.getElementById("buscar-apunte").value.trim().toLowerCase();
    var filtro = document.getElementById("filtro-asignatura").value;

    var sel = document.getElementById("filtro-asignatura");
    var lista = asignaturas();
    sel.innerHTML = '<option value="">Todas las asignaturas</option>' +
      lista.map(function (a) { return `<option ${a === filtro ? "selected" : ""}>${J.esc(a)}</option>`; }).join("");
    document.getElementById("lista-asignaturas").innerHTML =
      Array.from(new Set(lista.concat(J.datos.tareas.map(function (t) { return t.asignatura; }).filter(Boolean))))
        .map(function (a) { return `<option value="${J.esc(a)}">`; }).join("");

    var apuntes = J.datos.apuntes
      .filter(function (a) {
        if (filtro && a.asignatura !== filtro) return false;
        if (!busqueda) return true;
        return (a.titulo + " " + a.asignatura + " " + a.contenido).toLowerCase().indexOf(busqueda) !== -1;
      })
      .sort(function (a, b) { return b.editado - a.editado; });

    var ul = document.getElementById("lista-apuntes");
    if (!apuntes.length) {
      ul.innerHTML = `<li class="lista-vacia">${J.datos.apuntes.length ? "Nada coincide con la búsqueda." : "Aún no tienes apuntes."}</li>`;
      return;
    }
    ul.innerHTML = apuntes.map(function (a) {
      var extracto = a.contenido.replace(/[#*`>_-]/g, "").replace(/\s+/g, " ").slice(0, 90);
      return `
        <li>
          <button class="apunte-item ${a.id === actual ? "activo" : ""}" data-apunte="${a.id}">
            <span class="apunte-item-asig">${J.esc(a.asignatura || "Sin asignatura")}</span>
            <strong>${J.esc(a.titulo)}</strong>
            <small>${J.esc(extracto)}${a.contenido.length > 90 ? "…" : ""}</small>
          </button>
        </li>`;
    }).join("");
  }

  function abrir(id) {
    var a = apunte(id);
    actual = a ? id : null;
    document.getElementById("apunte-vacio").hidden = !!a;
    document.getElementById("apunte-contenido").hidden = !a;
    document.querySelector(".estudio").classList.toggle("con-apunte", !!a);
    pintarLista();
    if (!a) return;
    document.getElementById("apunte-asignatura").textContent = a.asignatura || "Sin asignatura";
    document.getElementById("apunte-titulo").textContent = a.titulo;
    document.getElementById("apunte-fecha").textContent =
      "Editado el " + fechaHumana(a.editado) + " · " + a.contenido.split(/\s+/).filter(Boolean).length + " palabras";
    document.getElementById("apunte-texto").innerHTML = J.markdown(a.contenido) || "<p><em>Apunte vacío.</em></p>";

    var cont = document.getElementById("tutor-mensajes");
    cont.innerHTML = "";
    var conv = conversaciones[id] || [];
    if (!conv.length) {
      J.burbuja(cont, "assistant", "Elige qué quieres hacer con **" + a.titulo + "** o pregúntame lo que no entiendas.");
    }
    conv.forEach(function (m) { J.burbuja(cont, m.role, m.content); });
    cambiarPestana(document.querySelector(".pestana.activa").getAttribute("data-pestana"));
  }

  function cambiarPestana(nombre) {
    document.querySelectorAll(".pestana").forEach(function (p) {
      p.classList.toggle("activa", p.getAttribute("data-pestana") === nombre);
    });
    document.getElementById("apunte-texto").hidden = nombre !== "leer";
    document.getElementById("tutor").hidden = nombre !== "jarvis";
  }

  async function preguntarTutor(texto, visible) {
    var a = apunte(actual);
    if (!a || controlador || !texto.trim()) return;
    var conv = (conversaciones[a.id] = conversaciones[a.id] || []);
    var cont = document.getElementById("tutor-mensajes");

    conv.push({ role: "user", content: texto });
    J.burbuja(cont, "user", visible || texto);
    var b = J.burbuja(cont, "assistant");
    b.escribiendo();

    var sistema = J.instrucciones(texto, { agenda: false, acciones: false }) +
      "\n\nAhora actúas como TUTOR del siguiente apunte del usuario. Básate en él; si algo no aparece en el apunte, puedes completarlo con tu conocimiento pero avísalo." +
      "\n\n=== APUNTE: " + a.titulo + (a.asignatura ? " (" + a.asignatura + ")" : "") + " ===\n" +
      a.contenido.slice(0, 14000) + (a.contenido.length > 14000 ? "\n[…apunte recortado…]" : "") + "\n=== FIN DEL APUNTE ===";

    controlador = new AbortController();
    document.body.classList.add("pensando-ia");
    try {
      J.nucleo.estado("pensando");
      var r = await J.ia.conversar(
        [{ role: "system", content: sistema }].concat(conv.slice(-16)),
        { senal: controlador.signal, alTrozo: function (t) { b.poner(t); J.nucleo.pulso(0.5); } }
      );
      conv.push({ role: "assistant", content: r });
      J.nucleo.estado("espera");
      J.voz.hablar(r);
    } catch (e) {
      conv.pop();
      if (e.name !== "AbortError") b.error(e.message);
    } finally {
      controlador = null;
      document.body.classList.remove("pensando-ia");
      if (J.nucleo.actual() === "pensando") J.nucleo.estado("espera");
    }
  }

  function abrirEditor(a) {
    editando = a ? a.id : null;
    document.getElementById("modal-apunte-titulo").textContent = a ? "Editar apunte" : "Nuevo apunte";
    document.getElementById("apunte-in-titulo").value = a ? a.titulo : "";
    document.getElementById("apunte-in-asignatura").value = a ? a.asignatura : (document.getElementById("filtro-asignatura").value || "");
    document.getElementById("apunte-in-contenido").value = a ? a.contenido : "";
    document.getElementById("modal-apunte").showModal();
  }

  function guardarEditor() {
    var datos = {
      titulo: document.getElementById("apunte-in-titulo").value.trim(),
      asignatura: document.getElementById("apunte-in-asignatura").value.trim(),
      contenido: document.getElementById("apunte-in-contenido").value,
      editado: Date.now(),
    };
    if (!datos.titulo) return;
    var id = editando;
    if (id) {
      Object.assign(apunte(id), datos);
      J.aviso("Apunte guardado");
    } else {
      id = J.uid();
      J.datos.apuntes.push(Object.assign({ id: id, creado: Date.now() }, datos));
      J.aviso("Apunte creado");
    }
    J.guardar();
    J.memoria.guardarApunte(apunte(id));
    abrir(id);
    J.refrescar();
  }

  function importar(archivos) {
    var pendientes = archivos.length, creados = 0, ultimo = null;
    Array.prototype.forEach.call(archivos, function (f) {
      var lector = new FileReader();
      lector.onload = function () {
        ultimo = J.uid();
        J.datos.apuntes.push({
          id: ultimo,
          titulo: f.name.replace(/\.(txt|md|markdown)$/i, ""),
          asignatura: document.getElementById("filtro-asignatura").value || "",
          contenido: String(lector.result),
          creado: Date.now(),
          editado: Date.now(),
        });
        creados++;
        J.memoria.guardarApunte(J.datos.apuntes[J.datos.apuntes.length - 1]);
        if (--pendientes === 0) {
          J.guardar();
          J.aviso(creados + (creados === 1 ? " apunte importado" : " apuntes importados"));
          abrir(ultimo);
          J.refrescar();
        }
      };
      lector.onerror = function () { if (--pendientes === 0) J.refrescar(); };
      lector.readAsText(f);
    });
  }

  function iniciar() {
    document.getElementById("buscar-apunte").addEventListener("input", pintarLista);
    document.getElementById("filtro-asignatura").addEventListener("change", pintarLista);
    document.getElementById("boton-nuevo-apunte").addEventListener("click", function () { abrirEditor(null); });
    document.getElementById("importar-apuntes").addEventListener("change", function (e) {
      if (e.target.files.length) importar(e.target.files);
      e.target.value = "";
    });
    document.getElementById("lista-apuntes").addEventListener("click", function (e) {
      var b = e.target.closest("[data-apunte]");
      if (b) abrir(b.getAttribute("data-apunte"));
    });
    document.getElementById("volver-biblioteca").addEventListener("click", function () { abrir(null); });
    document.getElementById("apunte-editar").addEventListener("click", function () { abrirEditor(apunte(actual)); });
    document.getElementById("apunte-borrar").addEventListener("click", function () {
      var a = apunte(actual);
      if (!a || !confirm("¿Borrar el apunte «" + a.titulo + "»? No se puede deshacer.")) return;
      J.datos.apuntes = J.datos.apuntes.filter(function (x) { return x.id !== a.id; });
      delete conversaciones[a.id];
      J.guardar();
      abrir(null);
      J.refrescar();
      J.aviso("Apunte borrado");
    });
    document.querySelectorAll(".pestana").forEach(function (p) {
      p.addEventListener("click", function () { cambiarPestana(p.getAttribute("data-pestana")); });
    });
    document.getElementById("tutor-pizarra").addEventListener("click", function () {
      var a = apunte(actual);
      if (!a) return;
      J.ir("pizarra");
      J.pizarra.resolver("Explícame en la pizarra, paso a paso, el tema de mi apunte «" + a.titulo + "»:\n\n" + a.contenido.slice(0, 6000));
    });
    document.querySelectorAll("[data-tutor]").forEach(function (b) {
      b.addEventListener("click", function () {
        preguntarTutor(ORDENES[b.getAttribute("data-tutor")], b.textContent.trim());
      });
    });

    var ta = document.getElementById("tutor-texto");
    J.autoAltura(ta);
    function enviarTutor() { var t = ta.value; ta.value = ""; ta.style.height = "auto"; preguntarTutor(t); }
    document.getElementById("tutor-form").addEventListener("submit", function (e) { e.preventDefault(); enviarTutor(); });
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviarTutor(); } });

    document.getElementById("form-apunte").addEventListener("submit", function (e) {
      e.preventDefault();
      guardarEditor();
      document.getElementById("modal-apunte").close();
    });
    pintarLista();
  }

  return { iniciar: iniciar, pintar: pintarLista, abrir: abrir, nuevo: function () { abrirEditor(null); } };
})();
