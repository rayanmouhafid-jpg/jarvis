/* ============================================================================
   CEREBROS DE IA: varias IAs gratuitas en la nube + Ollama en tu ordenador.
   Si una falla o se queda sin cupo gratis, Jarvis salta automáticamente a la
   siguiente, y al final a Ollama local: así la conversación no se corta nunca.
   ============================================================================ */
window.J = window.J || {};

J.ia = (function () {
  /* Proveedores gratuitos compatibles con el formato de OpenAI */
  var PROVEEDORES = {
    groq: {
      nombre: "Groq",
      url: "https://api.groq.com/openai/v1",
      modelo: "llama-3.3-70b-versatile",
      claveEn: "https://console.groq.com/keys",
      nota: "Muy rápido. Cupo gratis diario amplio.",
    },
    gemini: {
      nombre: "Google Gemini",
      url: "https://generativelanguage.googleapis.com/v1beta/openai",
      modelo: "gemini-2.5-flash",
      claveEn: "https://aistudio.google.com/apikey",
      nota: "Muy listo y con mucho contexto. Gratis con cuenta de Google.",
    },
    openrouter: {
      nombre: "OpenRouter",
      url: "https://openrouter.ai/api/v1",
      modelo: "meta-llama/llama-3.3-70b-instruct:free",
      claveEn: "https://openrouter.ai/keys",
      nota: "Muchos modelos gratis (los que acaban en «:free»).",
    },
    cerebras: {
      nombre: "Cerebras",
      url: "https://api.cerebras.ai/v1",
      modelo: "llama-3.3-70b",
      claveEn: "https://cloud.cerebras.ai",
      nota: "Rapidísimo. Cupo gratis diario.",
    },
    mistral: {
      nombre: "Mistral",
      url: "https://api.mistral.ai/v1",
      modelo: "mistral-small-latest",
      claveEn: "https://console.mistral.ai/api-keys",
      nota: "IA europea, buen español. Plan gratuito de pruebas.",
    },
    github: {
      nombre: "GitHub Models",
      url: "https://models.github.ai/inference",
      modelo: "openai/gpt-4.1-mini",
      claveEn: "https://github.com/settings/personal-access-tokens/new",
      nota: "Gratis con tu cuenta de GitHub: GPT-4.1, Llama, DeepSeek… Crea un token con el permiso «Models: read».",
    },
    nvidia: {
      nombre: "NVIDIA NIM",
      url: "https://integrate.api.nvidia.com/v1",
      modelo: "meta/llama-3.3-70b-instruct",
      claveEn: "https://build.nvidia.com/settings/api-keys",
      nota: "Créditos gratis al registrarte; decenas de modelos abiertos.",
    },
    cohere: {
      nombre: "Cohere",
      url: "https://api.cohere.ai/compatibility/v1",
      modelo: "command-a-03-2025",
      claveEn: "https://dashboard.cohere.com/api-keys",
      nota: "Clave de prueba gratuita; muy buen español.",
    },
    sambanova: {
      nombre: "SambaNova",
      url: "https://api.sambanova.ai/v1",
      modelo: "Meta-Llama-3.3-70B-Instruct",
      claveEn: "https://cloud.sambanova.ai/apis",
      nota: "Rapidísimo. Nivel gratuito con límite por minuto.",
    },
    huggingface: {
      nombre: "Hugging Face",
      url: "https://router.huggingface.co/v1",
      modelo: "meta-llama/Llama-3.3-70B-Instruct",
      claveEn: "https://huggingface.co/settings/tokens",
      nota: "Créditos gratis cada mes; miles de modelos (token con permiso «Inference»).",
    },
    personalizado: {
      nombre: "Otro (compatible con OpenAI)",
      url: "",
      urlEditable: true,
      modelo: "",
      claveEn: "https://github.com/cheahjs/free-llm-api-resources",
      nota: "Cualquier servicio con formato OpenAI (Together, Chutes, LM Studio…). Pega su dirección «/v1», clave y modelo.",
    },
  };

  /* Si una IA rechaza la conexión directa desde la página (CORS), se reintenta
     a través del servidor local de Jarvis (solo cuando Jarvis va por localhost). */
  function hayProxy() { return /^http:\/\/(localhost|127\.0\.0\.1):8735$/.test(location.origin); }
  async function pedirRed(url, init) {
    try {
      return await fetch(url, init);
    } catch (e) {
      if (e.name === "AbortError" || !hayProxy()) throw e;
      var cab = Object.assign({}, init.headers || {}, { "X-Jarvis": "1", "X-Jarvis-Destino": url });
      return fetch("/__proxy", Object.assign({}, init, { headers: cab }));
    }
  }

  var estado = { local: false, modelosLocales: [], ultimo: "", fallos: {} };

  function config(id) {
    var p = J.datos.ajustes.proveedores;
    p[id] = p[id] || { clave: "", modelo: PROVEEDORES[id].modelo, activo: false };
    return p[id];
  }

  function urlOllama() {
    return (J.datos.ajustes.url || "http://localhost:11434").replace(/\/+$/, "");
  }

  /* Orden en que se prueban los cerebros */
  function cadena() {
    var lista = [];
    if (J.datos.ajustes.cerebro !== "local") {
      Object.keys(PROVEEDORES).forEach(function (id) {
        var c = config(id);
        // Un proveedor que falló hace menos de 2 minutos se salta un rato
        var enPausa = estado.fallos[id] && Date.now() - estado.fallos[id] < 120000;
        if (c.activo && c.clave && !enPausa && (!PROVEEDORES[id].urlEditable || c.url)) lista.push(id);
      });
    }
    if (J.datos.ajustes.modelo) lista.push("ollama");
    return lista;
  }

  function nombreDe(id) {
    if (id === "ollama") return "Ollama · " + J.datos.ajustes.modelo;
    return PROVEEDORES[id].nombre + " · " + config(id).modelo;
  }

  /* ---------- Ollama (local) ---------- */
  async function comprobarLocal() {
    try {
      var r = await fetch(urlOllama() + "/api/tags", { cache: "no-store" });
      if (!r.ok) throw new Error();
      var j = await r.json();
      estado.modelosLocales = (j.models || []).map(function (m) { return m.name; });
      estado.local = true;
      var aj = J.datos.ajustes;
      if (!aj.modelo || estado.modelosLocales.indexOf(aj.modelo) === -1) {
        aj.modelo = estado.modelosLocales[0] || "";
        J.guardar();
      }
    } catch (e) {
      estado.local = false;
      estado.modelosLocales = [];
    }
    document.dispatchEvent(new CustomEvent("ia-estado", { detail: estado }));
    return estado;
  }

  async function leerOllama(mensajes, op) {
    var r = await fetch(urlOllama() + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: J.datos.ajustes.modelo, messages: mensajes, stream: true, options: { num_ctx: 8192, temperature: 0.4, top_p: 0.9 } }),
      signal: op.senal,
    });
    if (!r.ok) throw new Error("Ollama: error " + r.status);
    var lector = r.body.getReader(), dec = new TextDecoder(), resto = "", total = "";
    while (true) {
      var paso = await lector.read();
      if (paso.done) break;
      resto += dec.decode(paso.value, { stream: true });
      var lineas = resto.split("\n");
      resto = lineas.pop();
      lineas.forEach(function (l) {
        if (!l.trim()) return;
        var d = JSON.parse(l);
        if (d.error) throw new Error(d.error);
        if (d.message && d.message.content) { total += d.message.content; op.alTrozo && op.alTrozo(total); }
      });
    }
    return total;
  }

  /* ---------- Proveedores en la nube (formato OpenAI, con streaming SSE) ---------- */
  async function leerNube(id, mensajes, op) {
    var p = PROVEEDORES[id], c = config(id);
    var base = (p.urlEditable ? c.url : p.url || "").replace(/\/+$/, "");
    if (!base) throw new Error(p.nombre + ": falta la dirección");
    var cab = { "Content-Type": "application/json", Authorization: "Bearer " + c.clave };
    if (id === "openrouter") { cab["X-Title"] = "JARVIS"; }
    var r = await pedirRed(base + "/chat/completions", {
      method: "POST",
      headers: cab,
      body: JSON.stringify({ model: c.modelo, messages: mensajes, stream: true, temperature: 0.5 }),
      signal: op.senal,
    });
    if (!r.ok) {
      var t = await r.text().catch(function () { return ""; });
      var e = new Error(p.nombre + ": " + (r.status === 429 ? "cupo gratis agotado por ahora" : r.status === 401 ? "clave no válida" : "error " + r.status) + " " + t.slice(0, 120));
      e.estado = r.status;
      throw e;
    }
    var lector = r.body.getReader(), dec = new TextDecoder(), resto = "", total = "";
    while (true) {
      var paso = await lector.read();
      if (paso.done) break;
      resto += dec.decode(paso.value, { stream: true });
      var lineas = resto.split("\n");
      resto = lineas.pop();
      for (var i = 0; i < lineas.length; i++) {
        var l = lineas[i].trim();
        if (!l.startsWith("data:")) continue;
        var dato = l.slice(5).trim();
        if (dato === "[DONE]") continue;
        try {
          var j = JSON.parse(dato);
          var trozo = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
          if (trozo) { total += trozo; op.alTrozo && op.alTrozo(total); }
        } catch (err) { /* línea incompleta: se ignora */ }
      }
    }
    return total;
  }

  /**
   * Conversa con el mejor cerebro disponible, saltando al siguiente si falla.
   * mensajes: [{role, content}] · op: {alTrozo(texto), senal, alCambiar(nombre)}
   */
  async function conversar(mensajes, op) {
    op = op || {};
    var lista = cadena();
    if (!lista.length) {
      throw new Error("No tengo ningún cerebro disponible. Activa una IA gratis en Ajustes → Cerebros, o abre Jarvis desde su icono para usar Ollama.");
    }
    var errores = [];
    for (var i = 0; i < lista.length; i++) {
      var id = lista[i];
      var recibido = false;
      var opInterna = {
        senal: op.senal,
        alTrozo: function (t) { recibido = true; op.alTrozo && op.alTrozo(t); },
      };
      try {
        estado.ultimo = nombreDe(id);
        op.alCambiar && op.alCambiar(estado.ultimo);
        document.dispatchEvent(new CustomEvent("ia-cerebro", { detail: estado.ultimo }));
        var res = id === "ollama" ? await leerOllama(mensajes, opInterna) : await leerNube(id, mensajes, opInterna);
        if (res.trim()) { delete estado.fallos[id]; return res; }
        throw new Error(nombreDe(id) + ": respuesta vacía");
      } catch (e) {
        if (e.name === "AbortError") throw e;
        if (recibido) throw e; // ya se estaba escribiendo: no se repite con otro cerebro
        if (id !== "ollama") estado.fallos[id] = Date.now();
        errores.push(e.message || String(e));
        if (id === "ollama") comprobarLocal();
      }
    }
    throw new Error("Ningún cerebro respondió:\n- " + errores.join("\n- "));
  }

  /* Respuesta completa sin streaming (para tareas internas como resumir) */
  function pedir(mensajes) { return conversar(mensajes, {}); }

  /* Prueba un proveedor concreto (botón «Probar» de Ajustes) */
  async function probar(id) {
    var res = await leerNube(id, [{ role: "user", content: "Responde solo: OK" }], {});
    return res.trim();
  }

  /* Lista los modelos de un proveedor (botón «Ver modelos») */
  async function modelos(id) {
    var p = PROVEEDORES[id], c = config(id);
    var base = (p.urlEditable ? c.url : p.url || "").replace(/\/+$/, "");
    var r = await pedirRed(base + "/models", { headers: { Authorization: "Bearer " + c.clave } });
    if (!r.ok) throw new Error("Error " + r.status);
    var j = await r.json();
    var lista = Array.isArray(j) ? j : (j.data || j.models || []);
    return lista.map(function (m) { return String(m.id || m.name || "").replace(/^models\//, ""); }).filter(Boolean).sort();
  }

  function hayNube() {
    return Object.keys(PROVEEDORES).some(function (id) { var c = config(id); return c.activo && c.clave; });
  }

  return {
    PROVEEDORES: PROVEEDORES,
    config: config,
    estado: estado,
    comprobarLocal: comprobarLocal,
    conversar: conversar,
    pedir: pedir,
    probar: probar,
    modelos: modelos,
    cadena: cadena,
    nombreDe: nombreDe,
    hayNube: hayNube,
    pedirRed: pedirRed,
  };
})();
