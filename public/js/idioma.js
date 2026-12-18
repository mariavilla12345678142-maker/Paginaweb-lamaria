// ===== Idioma ES/EN =====
// El texto de la página está en español. Si la persona elige inglés (botón ES/EN),
// este archivo cambia cada texto por su traducción de js/idioma-en.js.
// Para agregar o corregir una traducción, se edita solo idioma-en.js.
(function () {
  var LM = window.LM = window.LM || {};
  var guardado = null;
  try { guardado = localStorage.getItem('lm-lang'); } catch (e) {}
  var param = (location.search.match(/[?&]lang=(es|en)/) || [])[1];
  if (param) { guardado = param; try { localStorage.setItem('lm-lang', param); } catch (e) {} }
  LM.lang = guardado === 'en' ? 'en' : 'es';

  var INLINE = { A: 1, B: 1, STRONG: 1, EM: 1, SPAN: 1, I: 1, SMALL: 1, BR: 1, U: 1, SUP: 1, SUB: 1, ABBR: 1 };
  var SALTAR = { SCRIPT: 1, STYLE: 1, SVG: 1, NOSCRIPT: 1, TEXTAREA: 1, IFRAME: 1, VIDEO: 1 };
  var ATTRS = ['alt', 'aria-label', 'placeholder', 'title', 'content'];
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  LM.norm = norm;

  // ¿El elemento solo tiene texto y etiquetas "en línea"? Entonces se traduce completo.
  function esUnidad(el) {
    if (!norm(el.textContent)) return false;
    for (var i = 0; i < el.children.length; i++) {
      var c = el.children[i];
      if (!INLINE[c.tagName] || !esUnidad2(c)) return false;
    }
    return true;
  }
  function esUnidad2(el) {
    for (var i = 0; i < el.children.length; i++) if (!INLINE[el.children[i].tagName]) return false;
    return true;
  }

  var buscadas = null;
  function dic() { return window.LM_EN || {}; }
  function tiene(d, k) { return Object.prototype.hasOwnProperty.call(d, k); }
  function reglas(s) { // textos con números o fechas que la página arma sola
    var R = window.LM_EN_REGLAS || [];
    for (var i = 0; i < R.length; i++) { if (R[i][0].test(s)) return s.replace(R[i][0], R[i][1]); }
    return null;
  }
  function t(s) { // traduce un texto suelto (o devuelve el mismo)
    if (LM.lang !== 'en') return s;
    var k = norm(s), d = dic();
    if (tiene(d, k)) return d[k];
    var r = reglas(k); return r !== null ? r : s;
  }
  LM.t = t;

  function atributos(el) {
    var d = dic();
    ATTRS.forEach(function (a) {
      if (!el.hasAttribute || !el.hasAttribute(a)) return;
      if (a === 'content' && el.tagName !== 'META') return;
      var v = norm(el.getAttribute(a));
      if (tiene(d, v)) el.setAttribute(a, d[v]);
      else { var r = reglas(v); if (r !== null) el.setAttribute(a, r); else if (buscadas && /[a-záéíóúñ]{3}/i.test(v)) buscadas['[' + a + '] ' + v] = 1; }
    });
  }

  // Convierte un elemento con etiquetas en línea en un texto con marcas {1}…{/1} (para traducir la frase completa)
  function serializar(el) {
    var formas = [], key = '';
    (function ir(nodo) {
      for (var n = nodo.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) key += n.nodeValue;
        else if (n.nodeType === 1) {
          if (n.tagName === 'BR') { key += '{br}'; continue; }
          formas.push(n); var i = formas.length; key += '{' + i + '}'; ir(n); key += '{/' + i + '}';
        }
      }
    })(el);
    return { key: norm(key), formas: formas };
  }
  function reconstruir(el, texto, formas) {
    while (el.firstChild) el.removeChild(el.firstChild);
    var pila = [el], partes = texto.split(/(\{\/?(?:\d+|br)\})/);
    partes.forEach(function (p) {
      var m = /^\{(\/?)(\d+|br)\}$/.exec(p), actual = pila[pila.length - 1];
      if (!m) { if (p) actual.appendChild(document.createTextNode(p)); return; }
      if (m[2] === 'br') { actual.appendChild(document.createElement('br')); return; }
      if (m[1]) { if (pila.length > 1) pila.pop(); return; }
      var base = formas[+m[2] - 1]; if (!base) return;
      var nuevo = base.cloneNode(false); actual.appendChild(nuevo); pila.push(nuevo);
    });
  }
  function textoSuelto(n, d) { // traduce un nodo de texto
    var k = norm(n.nodeValue); if (!k) return;
    var v = tiene(d, k) ? d[k] : reglas(k);
    if (v !== null && v !== undefined) n.nodeValue = (/^\s/.test(n.nodeValue) ? ' ' : '') + v + (/\s$/.test(n.nodeValue) ? ' ' : '');
    else if (buscadas && /[a-záéíóúñ]{3}/i.test(k)) buscadas[k] = 1;
  }
  function textosDe(el, d) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, lista = [];
    while ((n = w.nextNode())) { if (!n.parentNode || !SALTAR[n.parentNode.tagName.toUpperCase()]) lista.push(n); }
    lista.forEach(function (x) { textoSuelto(x, d); });
  }

  function recorrer(el) {
    if (el.nodeType !== 1) return;
    atributos(el);
    if (SALTAR[el.tagName.toUpperCase()]) return;
    var d = dic();
    if (esUnidad(el)) {
      var sz = serializar(el);
      if (tiene(d, sz.key)) { reconstruir(el, d[sz.key], sz.formas); atributosHijos(el); return; }
      if (buscadas && /\{/.test(sz.key)) buscadas[sz.key] = 1;
      textosDe(el, d); atributosHijos(el);
      return;
    }
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) textoSuelto(n, d);
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) recorrer(c);
  }
  function atributosHijos(el) {
    var todos = el.querySelectorAll('*');
    for (var i = 0; i < todos.length; i++) atributos(todos[i]);
  }
  function enNuevo(n) { // contenido que la página agrega después: se traduce por nodos de texto
    var d = dic();
    if (n.nodeType === 3) { if (n.parentNode && !SALTAR[n.parentNode.tagName.toUpperCase()]) textoSuelto(n, d); return; }
    if (n.nodeType !== 1 || SALTAR[n.tagName.toUpperCase()]) return;
    atributos(n); atributosHijos(n); textosDe(n, d);
  }

  LM.traducir = function (raiz) { recorrer(raiz || document.body); };
  LM.faltantes = function () { // para revisar qué falta traducir (uso interno)
    buscadas = {};
    var tit = norm(document.title); if (!Object.prototype.hasOwnProperty.call(dic(), tit)) buscadas[tit] = 1;
    document.querySelectorAll('meta[name=description],meta[property="og:title"],meta[property="og:description"],meta[name="twitter:title"],meta[name="twitter:description"]').forEach(atributos);
    recorrer(document.body);
    var r = Object.keys(buscadas); buscadas = null; return r;
  };

  function inicio() {
    // Botón ES/EN en el encabezado y en el menú del celular
    var otro = LM.lang === 'en' ? 'ES' : 'EN';
    var etiqueta = LM.lang === 'en' ? 'Ver la página en español' : 'View this page in English';
    document.querySelectorAll('.encabezado > .contenedor, .barra > .contenedor').forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'boton-idioma'; b.textContent = otro;
      b.setAttribute('aria-label', etiqueta); b.setAttribute('lang', otro.toLowerCase());
      b.addEventListener('click', function () { LM.cambiar(otro.toLowerCase()); });
      c.appendChild(b);
    });
    var mm = document.getElementById('menu-movil');
    if (mm) {
      var b2 = document.createElement('button');
      b2.type = 'button'; b2.className = 'boton-idioma boton-idioma-menu'; b2.textContent = LM.lang === 'en' ? 'Español' : 'English';
      b2.addEventListener('click', function () { LM.cambiar(otro.toLowerCase()); });
      mm.appendChild(b2);
    }
    if (LM.lang !== 'en') return;
    document.documentElement.lang = 'en';
    var d = dic();
    var tit = norm(document.title); if (d[tit]) document.title = d[tit];
    document.querySelectorAll('meta[name=description],meta[property="og:title"],meta[property="og:description"],meta[name="twitter:title"],meta[name="twitter:description"]').forEach(atributos);
    recorrer(document.body);
    // Textos que la página escribe después (resúmenes, mensajes): se traducen al aparecer
    if (window.MutationObserver) {
      var ocupado = false;
      new MutationObserver(function (muts) {
        if (ocupado) return; ocupado = true;
        muts.forEach(function (m) {
          m.addedNodes.forEach(enNuevo);
          if (m.type === 'characterData') enNuevo(m.target);
        });
        ocupado = false;
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }
  LM.cambiar = function (l) {
    try { localStorage.setItem('lm-lang', l); } catch (e) {}
    var u = location.href.replace(/([?&])lang=(es|en)&?/, '$1').replace(/[?&]$/, '');
    location.href = u;
  };
  inicio(); // este archivo se carga al final de la página, antes de los demás scripts
})();
