/* ============================================================================
   MARKDOWN SENCILLO (sin dependencias, funciona sin internet)
   Soporta: # títulos, **negrita**, *cursiva*, `código`, bloques ```, listas,
   listas numeradas, citas >, separadores --- y enlaces [texto](url).
   Todo el texto se escapa antes de dar formato (seguro).
   ============================================================================ */
window.J = window.J || {};

J.markdown = function (fuente) {
  var esc = J.esc;
  var lineas = String(fuente || "").replace(/\r\n?/g, "\n").split("\n");
  var html = [];
  var lista = null; // 'ul' | 'ol'
  var enCodigo = false;
  var codigo = [];
  var parrafo = [];

  function enLinea(t) {
    t = esc(t);
    t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    t = t.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return t;
  }
  function cerrarLista() { if (lista) { html.push("</" + lista + ">"); lista = null; } }
  function cerrarParrafo() {
    if (parrafo.length) { html.push("<p>" + parrafo.map(enLinea).join("<br>") + "</p>"); parrafo = []; }
  }

  lineas.forEach(function (l) {
    if (/^\s*```/.test(l)) {
      if (enCodigo) {
        html.push("<pre><code>" + esc(codigo.join("\n")) + "</code></pre>");
        codigo = []; enCodigo = false;
      } else { cerrarParrafo(); cerrarLista(); enCodigo = true; }
      return;
    }
    if (enCodigo) { codigo.push(l); return; }

    var m;
    if (/^\s*$/.test(l)) { cerrarParrafo(); cerrarLista(); return; }
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) {
      cerrarParrafo(); cerrarLista();
      var n = Math.min(m[1].length + 1, 5);
      html.push("<h" + n + ">" + enLinea(m[2]) + "</h" + n + ">");
      return;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { cerrarParrafo(); cerrarLista(); html.push("<hr>"); return; }
    if ((m = /^\s*>\s?(.*)$/.exec(l))) { cerrarParrafo(); cerrarLista(); html.push("<blockquote>" + enLinea(m[1]) + "</blockquote>"); return; }
    if ((m = /^\s*[-*•]\s+(.*)$/.exec(l))) {
      cerrarParrafo();
      if (lista !== "ul") { cerrarLista(); html.push("<ul>"); lista = "ul"; }
      html.push("<li>" + enLinea(m[1]) + "</li>");
      return;
    }
    if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(l))) {
      cerrarParrafo();
      if (lista !== "ol") { cerrarLista(); html.push("<ol>"); lista = "ol"; }
      html.push("<li>" + enLinea(m[1]) + "</li>");
      return;
    }
    cerrarLista();
    parrafo.push(l);
  });

  if (enCodigo) html.push("<pre><code>" + esc(codigo.join("\n")) + "</code></pre>");
  cerrarParrafo();
  cerrarLista();
  return html.join("\n");
};
