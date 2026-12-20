/* ============================================================================
   MEMORIA INFINITA (con Obsidian)
   - Jarvis guarda recuerdos sobre ti (gustos, metas, datos, decisiones) y
     resúmenes de las conversaciones antiguas.
   - Todo se escribe además como notas Markdown en una bóveda de Obsidian
     (una carpeta de tu ordenador que eliges una vez).
   - En cada mensaje busca en TODA su memoria (recuerdos, apuntes, pizarras y
     las notas de la bóveda, incluidas las tuyas) y usa lo más relevante.
   ============================================================================ */
window.J = window.J || {};

J.memoria = (function () {
  var carpeta = null;      // FileSystemDirectoryHandle de la bóveda
  var notasBoveda = [];    // [{ruta, texto}] fragmentos indexados de la bóveda
  var estadoBoveda = "sin-conectar"; // sin-conectar | pendiente-permiso | conectada | no-soportado
  var RAIZ = "Jarvis";

  /* ---------- Recuerdos ---------- */
  function recordar(texto, tipo) {
    texto = String(texto || "").trim().replace(/\s+/g, " ");
    if (texto.length < 3) return null;
    var norm = normalizar(texto);
    var repetido = J.datos.recuerdos.find(function (r) { return normalizar(r.texto) === norm; });
    if (repetido) return repetido;
    var r = { id: J.uid(), texto: texto, tipo: tipo || "hecho", fecha: Date.now(), sync: false };
    J.datos.recuerdos.push(r);
    J.guardar();
    sincronizar();
    if (!J.modoPrueba) document.dispatchEvent(new CustomEvent("memoria-cambio"));
    return r;
  }

  function olvidar(id) {
    J.datos.recuerdos = J.datos.recuerdos.filter(function (r) { return r.id !== id; });
    J.guardar();
    document.dispatchEvent(new CustomEvent("memoria-cambio"));
  }

  /* ---------- Búsqueda (BM25 sencillo, sin dependencias) ---------- */
  var VACIAS = ("a al algo ante antes como con contra cual cuando de del desde donde dos el ella ellas ellos en entre era es esa ese eso esta este esto estos fue ha hay la las le les lo los mas me mi mis muy ni no nos o os otra otro para pero poco por porque que quien se ser si sin sobre su sus tambien te tiene tu tus un una uno unos y ya yo " +
    "como hacer hago tengo puedo quiero sabes dime explicame cual cuales que").split(" ");
  var setVacias = new Set(VACIAS);

  function normalizar(t) {
    return String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  function palabras(t) {
    return normalizar(t).split(" ").filter(function (w) { return w.length > 2 && !setVacias.has(w); }).map(function (w) {
      return w.length > 5 ? w.slice(0, w.length - 1) : w; // raíz muy simple (plural/género)
    });
  }

  function documentos() {
    var docs = [];
    J.datos.recuerdos.forEach(function (r) { docs.push({ fuente: r.tipo === "resumen" ? "Conversación pasada" : "Recuerdo", texto: r.texto }); });
    J.datos.apuntes.forEach(function (a) {
      trocear(a.contenido).forEach(function (t) { docs.push({ fuente: "Apunte «" + a.titulo + "»", texto: t }); });
    });
    J.datos.pizarras.slice(-50).forEach(function (p) { docs.push({ fuente: "Pizarra «" + p.pregunta.slice(0, 60) + "»", texto: p.contenido.slice(0, 900) }); });
    if (!J.modoPrueba) notasBoveda.forEach(function (n) { docs.push({ fuente: "Obsidian: " + n.ruta, texto: n.texto }); });
    return docs;
  }

  function trocear(texto) {
    var trozos = [], partes = String(texto).split(/\n\s*\n/), actual = "";
    partes.forEach(function (p) {
      if ((actual + "\n\n" + p).length > 900 && actual) { trozos.push(actual); actual = p; }
      else actual = actual ? actual + "\n\n" + p : p;
    });
    if (actual.trim()) trozos.push(actual);
    return trozos;
  }

  function buscar(consulta, n, minimo) {
    var q = palabras(consulta);
    if (!q.length) return [];
    var docs = documentos();
    var tok = docs.map(function (d) { return palabras(d.texto); });
    var media = tok.reduce(function (s, t) { return s + t.length; }, 0) / (tok.length || 1);
    var df = {};
    tok.forEach(function (t) { new Set(t).forEach(function (w) { df[w] = (df[w] || 0) + 1; }); });
    var N = docs.length;
    var res = docs.map(function (d, i) {
      var t = tok[i], tf = {}, punt = 0;
      t.forEach(function (w) { tf[w] = (tf[w] || 0) + 1; });
      q.forEach(function (w) {
        if (!tf[w]) return;
        var idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5));
        punt += idf * (tf[w] * 2.2) / (tf[w] + 1.2 * (0.25 + 0.75 * t.length / (media || 1)));
      });
      return { doc: d, punt: punt };
    }).filter(function (x) { return x.punt > (minimo || 0.4); });
    res.sort(function (a, b) { return b.punt - a.punt; });
    return res.slice(0, n || 6).map(function (x) { return x.doc; });
  }

  /* Contexto de memoria para un mensaje.
     op.personal = false → la petición NO es sobre el usuario (p. ej. «horario para un niño»):
                           no se añade nada personal para no contaminar la respuesta. */
  function contexto(consulta, op) {
    op = op || {};
    if (op.personal === false) return "";
    var partes = [];
    var perfil = J.datos.recuerdos.filter(function (r) { return r.tipo === "perfil"; }).slice(-25);
    if (perfil.length) partes.push("Datos del usuario:\n" + perfil.map(function (r) { return "- " + r.texto; }).join("\n"));
    var q = normalizar(consulta || "");
    if (/\b(antes|ayer|hablamos|dijiste|dije|recuerdas|la otra vez|ultima vez|conversacion)\b/.test(q)) {
      var resumenes = J.datos.recuerdos.filter(function (r) { return r.tipo === "resumen"; }).slice(-2);
      if (resumenes.length) partes.push("Conversaciones anteriores (resumen):\n" + resumenes.map(function (r) { return "- " + r.texto; }).join("\n"));
    }
    var relevantes = buscar(consulta, 4, 1.2);
    if (relevantes.length) {
      partes.push("Notas que pueden servir para esta pregunta:\n" + relevantes.map(function (d) {
        return "[" + d.fuente + "] " + d.texto.slice(0, 600);
      }).join("\n---\n"));
    }
    return partes.join("\n\n");
  }

  /* ---------- Bóveda de Obsidian (File System Access API) ---------- */
  function idb() {
    return new Promise(function (ok, mal) {
      var r = indexedDB.open("jarvis", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("kv"); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { mal(r.error); };
    });
  }
  async function idbPoner(k, v) {
    var db = await idb();
    return new Promise(function (ok) { var tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(v, k); tx.oncomplete = ok; });
  }
  async function idbLeer(k) {
    var db = await idb();
    return new Promise(function (ok) { var q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(null); }; });
  }

  function avisarEstado() { document.dispatchEvent(new CustomEvent("memoria-boveda", { detail: estadoBoveda })); }

  async function iniciar() {
    if (!window.showDirectoryPicker) { estadoBoveda = "no-soportado"; avisarEstado(); return; }
    try {
      var h = await idbLeer("boveda");
      if (!h) { avisarEstado(); return; }
      carpeta = h;
      var p = await h.queryPermission({ mode: "readwrite" });
      if (p === "granted") await activar();
      else { estadoBoveda = "pendiente-permiso"; avisarEstado(); }
    } catch (e) { avisarEstado(); }
  }

  async function elegir() {
    carpeta = await window.showDirectoryPicker({ id: "jarvis-boveda", mode: "readwrite", startIn: "documents" });
    await idbPoner("boveda", carpeta);
    await activar();
  }

  async function reconectar() {
    if (!carpeta) return elegir();
    var p = await carpeta.requestPermission({ mode: "readwrite" });
    if (p === "granted") await activar();
  }

  async function activar() {
    estadoBoveda = "conectada";
    avisarEstado();
    await sincronizar(true);
    await indexar();
  }

  async function subcarpeta(ruta) {
    var d = carpeta;
    for (var i = 0; i < ruta.length; i++) d = await d.getDirectoryHandle(ruta[i], { create: true });
    return d;
  }
  function nombreSeguro(t) { return String(t).replace(/[\\/:*?"<>|#^\[\]]/g, "-").replace(/\s+/g, " ").trim().slice(0, 90) || "Sin título"; }

  async function escribir(ruta, nombre, texto) {
    if (estadoBoveda !== "conectada" || J.modoPrueba) return false;
    try {
      var d = await subcarpeta([RAIZ].concat(ruta));
      var f = await d.getFileHandle(nombreSeguro(nombre) + ".md", { create: true });
      var w = await f.createWritable();
      await w.write(texto);
      await w.close();
      return true;
    } catch (e) { return false; }
  }

  function frontmatter(props) {
    return "---\n" + Object.keys(props).map(function (k) {
      var v = props[k];
      if (Array.isArray(v)) return k + ":\n" + v.map(function (x) { return "  - " + x; }).join("\n");
      return k + ": " + v;
    }).join("\n") + "\n---\n\n";
  }

  /* Escribe en la bóveda todo lo pendiente (recuerdos por día, perfil, agenda) */
  var sincronizando = false;
  async function sincronizar(todo) {
    if (estadoBoveda !== "conectada" || sincronizando || J.modoPrueba) return;
    sincronizando = true;
    try {
      // Recuerdos agrupados por día → Jarvis/Recuerdos/AAAA-MM-DD.md
      var porDia = {};
      J.datos.recuerdos.forEach(function (r) {
        if (!todo && r.sync) return;
        var dia = J.isoFecha(new Date(r.fecha));
        (porDia[dia] = porDia[dia] || true);
      });
      for (var dia in porDia) {
        var delDia = J.datos.recuerdos.filter(function (r) { return J.isoFecha(new Date(r.fecha)) === dia; });
        var texto = frontmatter({ tipo: "recuerdos", fecha: dia, tags: ["jarvis", "memoria"] }) +
          "# Recuerdos del " + J.fechaLarga(dia) + "\n\n" +
          delDia.map(function (r) {
            var h = new Date(r.fecha);
            var etiqueta = r.tipo === "perfil" ? " #perfil" : r.tipo === "resumen" ? " #conversacion" : "";
            return "- " + String(h.getHours()).padStart(2, "0") + ":" + String(h.getMinutes()).padStart(2, "0") + " " + r.texto + etiqueta;
          }).join("\n") + "\n\nVer también: [[Perfil]] · [[Agenda]]\n";
        if (await escribir(["Recuerdos"], dia, texto)) delDia.forEach(function (r) { r.sync = true; });
      }
      // Perfil completo
      var perfil = J.datos.recuerdos.filter(function (r) { return r.tipo === "perfil"; });
      await escribir([], "Perfil", frontmatter({ tipo: "perfil", tags: ["jarvis"] }) +
        "# Perfil de " + (J.datos.ajustes.nombre || "mi usuario") + "\n\nLo que Jarvis sabe de ti:\n\n" +
        (perfil.length ? perfil.map(function (r) { return "- " + r.texto; }).join("\n") : "_Todavía nada._") + "\n");
      // Agenda
      var tareas = J.datos.tareas.slice().sort(function (a, b) { return (a.fecha + (a.hora || "")).localeCompare(b.fecha + (b.hora || "")); });
      await escribir([], "Agenda", frontmatter({ tipo: "agenda", tags: ["jarvis", "agenda"] }) + "# Agenda\n\n" +
        tareas.map(function (t) {
          return "- [" + (t.hecha ? "x" : " ") + "] " + t.titulo + " 📅 " + t.fecha + (t.hora ? " " + t.hora : "") +
            " #" + t.tipo + (t.asignatura ? " · [[" + nombreSeguro(t.asignatura) + "]]" : "");
        }).join("\n") + "\n");
      J.guardar();
    } finally { sincronizando = false; }
  }

  async function guardarApunte(a) {
    return escribir(["Apuntes", nombreSeguro(a.asignatura || "General")], a.titulo,
      frontmatter({ tipo: "apunte", asignatura: a.asignatura || "General", tags: ["jarvis", "apuntes"] }) + a.contenido + "\n");
  }
  async function guardarPizarra(p) {
    return escribir(["Pizarra"], J.isoFecha(new Date(p.fecha)) + " " + p.pregunta.slice(0, 60),
      frontmatter({ tipo: "pizarra", fecha: J.isoFecha(new Date(p.fecha)), tags: ["jarvis", "pizarra"] }) +
      "# " + p.pregunta + "\n\n" + p.contenido + "\n");
  }
  async function guardarResumen(texto) {
    var ahora = new Date();
    return escribir(["Conversaciones"], J.isoFecha(ahora) + " " + String(ahora.getHours()).padStart(2, "0") + "h" + String(ahora.getMinutes()).padStart(2, "0"),
      frontmatter({ tipo: "conversacion", fecha: J.isoFecha(ahora), tags: ["jarvis", "conversacion"] }) + "# Resumen de conversación\n\n" + texto + "\n");
  }

  /* Lee todas las notas .md de la bóveda para poder buscar en ellas */
  async function indexar() {
    if (estadoBoveda !== "conectada") return;
    var nuevas = [], contador = 0;
    async function recorrer(dir, ruta) {
      for await (var entrada of dir.values()) {
        if (contador > 3000) return;
        if (entrada.kind === "directory") {
          if (entrada.name.charAt(0) === "." || entrada.name === "node_modules") continue;
          if (ruta === "" && entrada.name === RAIZ) continue; // la carpeta Jarvis/ es copia de lo que ya está en la app
          await recorrer(entrada, ruta + entrada.name + "/");
        } else if (/\.md$/i.test(entrada.name)) {
          contador++;
          try {
            var f = await entrada.getFile();
            if (f.size > 400000) continue;
            var txt = (await f.text()).replace(/^---[\s\S]*?---\s*/, "");
            trocear(txt).slice(0, 30).forEach(function (t) { nuevas.push({ ruta: ruta + entrada.name.replace(/\.md$/i, ""), texto: t }); });
          } catch (e) {}
        }
      }
    }
    try { await recorrer(carpeta, ""); } catch (e) {}
    notasBoveda = nuevas;
    document.dispatchEvent(new CustomEvent("memoria-cambio"));
  }

  return {
    recordar: recordar,
    normalizar: normalizar,
    olvidar: olvidar,
    buscar: buscar,
    contexto: contexto,
    iniciar: iniciar,
    elegir: elegir,
    reconectar: reconectar,
    sincronizar: sincronizar,
    indexar: indexar,
    guardarApunte: guardarApunte,
    guardarPizarra: guardarPizarra,
    guardarResumen: guardarResumen,
    estado: function () { return estadoBoveda; },
    nombreBoveda: function () { return carpeta ? carpeta.name : ""; },
    totalNotas: function () { return notasBoveda.length; },
  };
})();
