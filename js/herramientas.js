/* ============================================================================
   HERRAMIENTAS CON DATOS REALES (APIs públicas y gratuitas, SIN clave)
   Sacadas del catálogo «public-apis» de GitHub. Antes de responder, Jarvis
   detecta si tu pregunta necesita datos reales y los consulta:
     - El tiempo .......... Open-Meteo (open-meteo.com)
     - Qué/quién es X ..... Wikipedia en español
     - Cambio de moneda ... Frankfurter (tipos del Banco Central Europeo)
     - Festivos ........... Nager.Date (festivos de España)
     - Chistes ............ JokeAPI (en español)
   Los datos se añaden a las instrucciones de la IA como «datos en tiempo real».
   ============================================================================ */
window.J = window.J || {};

J.herramientas = (function () {
  var MONEDAS = {
    euro: "EUR", euros: "EUR", "€": "EUR", eur: "EUR",
    dolar: "USD", dolares: "USD", "$": "USD", usd: "USD",
    libra: "GBP", libras: "GBP", "£": "GBP", gbp: "GBP",
    yen: "JPY", yenes: "JPY", jpy: "JPY",
    franco: "CHF", francos: "CHF", chf: "CHF",
    peso: "MXN", pesos: "MXN", mxn: "MXN",
    real: "BRL", reales: "BRL", brl: "BRL",
    yuan: "CNY", yuanes: "CNY", cny: "CNY",
  };
  var CODIGO_TIEMPO = {
    0: "despejado", 1: "casi despejado", 2: "parcialmente nublado", 3: "nublado", 45: "niebla", 48: "niebla con escarcha",
    51: "llovizna débil", 53: "llovizna", 55: "llovizna intensa", 61: "lluvia débil", 63: "lluvia", 65: "lluvia fuerte",
    66: "lluvia helada", 67: "lluvia helada fuerte", 71: "nieve débil", 73: "nieve", 75: "nieve fuerte", 77: "granizo fino",
    80: "chubascos débiles", 81: "chubascos", 82: "chubascos fuertes", 85: "chubascos de nieve", 86: "chubascos de nieve fuertes",
    95: "tormenta", 96: "tormenta con granizo", 99: "tormenta fuerte con granizo",
  };

  function n(t) { return J.memoria.normalizar(t || ""); }

  async function pedirJson(url, ms) {
    var c = new AbortController();
    var t = setTimeout(function () { c.abort(); }, ms || 5000);
    try {
      var r = await fetch(url, { signal: c.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  /* ---------- ¿Qué herramientas necesita esta pregunta? ---------- */
  function detectar(texto) {
    var t = n(texto), lista = [];
    // Tiempo
    if (/\b(tiempo|clima|llover|llovera|lluvia|llueve|temperatura|grados|paraguas|calor|frio|nevar|nieve|sol|viento|previsión|prevision)\b/.test(t) &&
        !/\b(tiempo libre|cuanto tiempo|mucho tiempo|poco tiempo|a tiempo|tiempo de estudio|tiempos verbales|tiempo verbal)\b/.test(t)) {
      var m = /\b(?:en|de|para)\s+([a-zñ ]{3,40}?)(?:\s+(?:hoy|manana|esta|este|el|la|ahora|pasado)\b|[?.!,]|$)/.exec(t);
      var ciudad = m ? m[1].trim() : "";
      if (/^(la|el|mi|casa|clase|la calle|la playa|madrid hoy)$/.test(ciudad)) ciudad = "";
      lista.push({ tipo: "tiempo", ciudad: ciudad || J.datos.ajustes.ciudad || "Madrid", porDefecto: !ciudad, manana: /\bmanana\b/.test(t) });
    }
    // Cambio de moneda: «100 dólares a euros», «cuánto son 50 € en libras»
    var mm = /(\d+(?:[.,]\d+)?)\s*(euros?|dolar(?:es)?|libras?|yen(?:es)?|francos?|pesos?|reales?|real|yuan(?:es)?|eur|usd|gbp|jpy|chf|mxn|brl|cny|€|\$|£)\s*(?:a|en|son en|pasados a)\s*(euros?|dolar(?:es)?|libras?|yen(?:es)?|francos?|pesos?|reales?|real|yuan(?:es)?|eur|usd|gbp|jpy|chf|mxn|brl|cny)\b/.exec(String(texto).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
    var plano = String(texto).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    var inv = /cuant[oa]s\s+(euros?|dolar(?:es)?|libras?|yen(?:es)?|francos?|pesos?|reales?|yuan(?:es)?)\s+(?:son|hay en|equivalen a)\s+(\d+(?:[.,]\d+)?)\s*(euros?|dolar(?:es)?|libras?|yen(?:es)?|francos?|pesos?|reales?|real|yuan(?:es)?|€|\$|£)/.exec(plano);
    if (!mm && inv) mm = [inv[0], inv[2], inv[3], inv[1]];
    if (mm) {
      var de = MONEDAS[mm[2]], a = MONEDAS[mm[3]];
      if (de && a && de !== a) lista.push({ tipo: "moneda", cantidad: parseFloat(mm[1].replace(",", ".")), de: de, a: a });
    }
    // Festivos
    if (/\b(festivo|festivos|puente|puentes|dia libre|dias libres|vacaciones de)\b/.test(t)) lista.push({ tipo: "festivos" });
    // Chiste
    if (/\bchiste(s)?\b/.test(t)) lista.push({ tipo: "chiste" });
    // Wikipedia: «qué es X», «quién fue X», «háblame de X»
    var w = /^(?:y\s+)?(?:que|quien|quienes)\s+(?:es|fue|son|era|eran|fueron)\s+(?:el|la|los|las|un|una)?\s*(.{2,60}?)\??$/.exec(t) ||
            /\b(?:hablame|cuentame|informacion)\s+(?:de|sobre|acerca de)\s+(?:el|la|los|las)?\s*(.{2,60}?)\??$/.exec(t);
    if (w && !lista.length && !/\b(mi|mis|tu|tus|esto|eso|mejor|peor)\b/.test(w[1])) lista.push({ tipo: "wiki", tema: w[1].trim() });
    return lista;
  }

  /* ---------- Consultas ---------- */
  async function tiempo(h) {
    var geo = await pedirJson("https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=" + encodeURIComponent(h.ciudad));
    var lugar = geo.results && geo.results[0];
    if (!lugar) return "No encontré la ciudad «" + h.ciudad + "».";
    var d = await pedirJson("https://api.open-meteo.com/v1/forecast?latitude=" + lugar.latitude + "&longitude=" + lugar.longitude +
      "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3");
    var c = d.current, dd = d.daily;
    var dias = dd.time.map(function (f, i) {
      return (i === 0 ? "Hoy" : i === 1 ? "Mañana" : "Pasado mañana") + ": " + CODIGO_TIEMPO[dd.weather_code[i]] + ", " +
        Math.round(dd.temperature_2m_min[i]) + "–" + Math.round(dd.temperature_2m_max[i]) + " °C, prob. de lluvia " + dd.precipitation_probability_max[i] + " %";
    });
    return "Tiempo en " + lugar.name + (lugar.admin1 ? " (" + lugar.admin1 + ")" : "") + (h.porDefecto ? " [ciudad por defecto; el usuario no dijo ciudad]" : "") +
      ". Ahora: " + Math.round(c.temperature_2m) + " °C (sensación " + Math.round(c.apparent_temperature) + " °C), " + CODIGO_TIEMPO[c.weather_code] +
      ", viento " + Math.round(c.wind_speed_10m) + " km/h, humedad " + c.relative_humidity_2m + " %.\n" + dias.join("\n");
  }

  async function moneda(h) {
    var d = await pedirJson("https://api.frankfurter.app/latest?amount=" + h.cantidad + "&from=" + h.de + "&to=" + h.a);
    var v = d.rates && d.rates[h.a];
    if (v == null) return "No hay tipo de cambio para " + h.de + "→" + h.a + ".";
    return h.cantidad + " " + h.de + " = " + v.toLocaleString("es-ES", { maximumFractionDigits: 2 }) + " " + h.a + " (tipo del BCE del " + d.date + ").";
  }

  async function festivos() {
    var ano = new Date().getFullYear(), hoy = J.hoyIso();
    var a = await pedirJson("https://date.nager.at/api/v3/PublicHolidays/" + ano + "/ES");
    var b = await pedirJson("https://date.nager.at/api/v3/PublicHolidays/" + (ano + 1) + "/ES").catch(function () { return []; });
    var proximos = a.concat(b).filter(function (f) { return f.date >= hoy; }).slice(0, 8);
    return "Próximos festivos en España:\n" + proximos.map(function (f) {
      return "- " + J.fechaLarga(f.date) + " " + f.date.slice(0, 4) + ": " + f.localName + (f.global ? " (nacional)" : " (solo algunas comunidades: " + (f.counties || []).join(", ").replace(/ES-/g, "") + ")");
    }).join("\n");
  }

  async function chiste() {
    var d = await pedirJson("https://v2.jokeapi.dev/joke/Any?lang=es&blacklistFlags=nsfw,religious,political,racist,sexist,explicit");
    return "Chiste (cuéntalo con tu estilo): " + (d.type === "single" ? d.joke : d.setup + " — " + d.delivery);
  }

  async function wiki(h) {
    var base = "https://es.wikipedia.org";
    var busq = await pedirJson(base + "/w/api.php?action=query&list=search&format=json&origin=*&srlimit=1&srsearch=" + encodeURIComponent(h.tema));
    var r = busq.query && busq.query.search && busq.query.search[0];
    if (!r) return "";
    var res = await pedirJson(base + "/api/rest_v1/page/summary/" + encodeURIComponent(r.title.replace(/ /g, "_")));
    return res.extract ? "Wikipedia («" + res.title + "»): " + res.extract.slice(0, 1200) : "";
  }

  var FUENTES = { tiempo: "Open-Meteo", moneda: "Frankfurter (BCE)", festivos: "Nager.Date", chiste: "JokeAPI", wiki: "Wikipedia" };
  var FUNCIONES = { tiempo: tiempo, moneda: moneda, festivos: festivos, chiste: chiste, wiki: wiki };

  /**
   * Consulta las herramientas que hagan falta para una pregunta.
   * Devuelve { texto: "datos para la IA", fuentes: ["Open-Meteo", …] } o null.
   */
  async function consultar(pregunta) {
    if (J.datos.ajustes.herramientas === false) return null;
    var lista = detectar(pregunta);
    if (!lista.length) return null;
    var partes = [], fuentes = [];
    await Promise.all(lista.map(function (h) {
      return FUNCIONES[h.tipo](h).then(function (t) {
        if (t) { partes.push(t); fuentes.push(FUENTES[h.tipo]); }
      }).catch(function () { /* sin conexión o servicio caído: se responde sin esos datos */ });
    }));
    return partes.length ? { texto: partes.join("\n\n"), fuentes: fuentes } : null;
  }

  return { detectar: detectar, consultar: consultar };
})();
