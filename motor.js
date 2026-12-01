// Motor de la app Radar de valor: carga los datos, dibuja el panel y lanza la actualización en GitHub.
(function () {
  'use strict';
  var DEF = {sector: '', senal: '', orden: 'senal', q: '', todas: false, sel: '', graf: 'per'};
  var FUENTES = {acciones: 'acciones.json', avisos: 'avisos.json', comentarios: 'comentarios.json'};
  var FLUJO = 'actualizar.yml';
  var LS = 'radar-valor-ajustes';
  var REPO_DEFECTO = 'davillascorral/radar-valor';
  var EN_APP = location.hostname === 'appassets.androidplatform.net';
  var store = {}, calcs = {}, draws = {}, ondata = [];
  var params = Object.assign({}, DEF);
  var gen = 0, memo = {}, pendiente = false, ocupado = false;

  // ---- Mini motor de dibujo (mismas funciones que usa el panel) ----
  function data(id) {
    if (calcs[id]) {
      if (memo[id] && memo[id].gen === gen) return memo[id].v;
      var c = calcs[id], ins = c.inputs.map(data), v;
      if (ins.some(function (x) { return x.status !== 'ok'; })) {
        v = {status: ins.some(function (x) { return x.status === 'error'; }) ? 'error' : 'loading', data: null};
      } else {
        try { v = {status: 'ok', data: c.fn.apply(null, ins.map(function (x) { return x.data; }))}; }
        catch (e) { console.error(e); v = {status: 'error', data: null}; }
      }
      memo[id] = {gen: gen, v: v};
      return v;
    }
    return store[id] || {status: 'loading', data: []};
  }
  function render() {
    pendiente = false;
    gen++;
    ondata.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    document.querySelectorAll('#dash-root [data-draw]').forEach(function (el) {
      if (el.closest('[hidden]')) return;
      var f = draws[el.dataset.draw];
      if (typeof f === 'function') { try { f(el); } catch (e) { console.error(e); } }
    });
    document.documentElement.classList.toggle('ap-cargando', ['acciones', 'avisos'].some(function (id) { return data(id).status === 'loading'; }));
  }
  function programar() { if (!pendiente) { pendiente = true; requestAnimationFrame(render); } }
  window.dash = {
    colors: ['var(--ap-s1)', 'var(--ap-s2)', 'var(--ap-s3)'],
    data: data,
    calc: function (id, o) { calcs[id] = o; },
    loader: function () {},
    draw: function (n, fn) { if (fn) draws[n] = fn; else programar(); },
    onData: function (f) { ondata.push(f); },
    params: function () { return Object.assign({}, params); },
    setParams: function (o) { Object.assign(params, o); programar(); },
    resetParams: function () { params = Object.assign({}, DEF); programar(); },
    setLink: function () {},
    refresh: function () {}
  };
  var ancho = window.innerWidth;
  window.addEventListener('resize', function () { if (Math.abs(window.innerWidth - ancho) > 20) { ancho = window.innerWidth; programar(); } });

  // ---- Ajustes guardados solo en este móvil ----
  function ajustes() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
  function guardar(a) { try { localStorage.setItem(LS, JSON.stringify(a)); } catch (e) {} }
  function repoPorDefecto() {
    var h = location.hostname;
    if (/\.github\.io$/.test(h)) {
      var p = location.pathname.split('/').filter(Boolean)[0];
      return h.split('.')[0] + '/' + (p && p !== 'index.html' ? p : h);
    }
    return REPO_DEFECTO;
  }
  function repo() { return String(ajustes().repo || repoPorDefecto()).trim().replace(/^https:\/\/github\.com\//, '').replace(/\/+$/, ''); }

  // ---- Datos ----
  function gh(ruta, opt) {
    opt = opt || {};
    var a = ajustes();
    var cab = Object.assign({Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + a.token, 'X-GitHub-Api-Version': '2022-11-28'}, opt.headers || {});
    return fetch('https://api.github.com/repos/' + repo() + ruta, Object.assign({cache: 'no-store'}, opt, {headers: cab})).then(function (res) {
      if (!res.ok) return res.text().then(function (t) { var e = new Error(res.status + ' ' + t.slice(0, 160)); e.status = res.status; throw e; });
      return res.status === 204 ? null : (opt.raw ? res.text() : res.json());
    });
  }
  function leer(nombre) {
    var a = ajustes();
    var json = function (url) {
      return fetch(url, {cache: 'no-store'}).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
    };
    // Sin token: los últimos datos publicados en GitHub; si no hay conexión, los que trae la app.
    var porPagina = function () {
      return json('https://raw.githubusercontent.com/' + repo() + '/' + (a.rama || 'main') + '/data/' + nombre + '?t=' + Date.now())
        .catch(function () { return json('data/' + nombre); });
    };
    if (a.token && repo()) {
      return gh('/contents/data/' + nombre + '?ref=' + encodeURIComponent(a.rama || 'main') + '&t=' + Date.now(), {raw: true, headers: {Accept: 'application/vnd.github.raw+json'}})
        .then(JSON.parse).catch(porPagina);
    }
    return porPagina();
  }
  function cargar() {
    return Promise.all(Object.keys(FUENTES).map(function (id) {
      return leer(FUENTES[id]).then(function (j) {
        store[id] = {status: 'ok', data: Array.isArray(j.rows) ? j.rows : [], meta: j.meta};
      }).catch(function (e) {
        if (!store[id] || store[id].status !== 'ok') store[id] = {status: 'error', data: [], message: String(e)};
      });
    })).then(programar);
  }

  // ---- Interfaz de la app ----
  function $(s) { return document.querySelector(s); }
  function estado(txt, tipo, enlace) {
    var el = $('#ap-estado');
    if (!el) return;
    el.hidden = !txt;
    el.className = 'ap-estado' + (tipo ? ' ap-' + tipo : '');
    el.replaceChildren(document.createTextNode(txt || ''));
    if (enlace && /^https:\/\//.test(enlace)) {
      var a = document.createElement('a');
      a.href = enlace; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = ' Ver detalle';
      el.append(a);
    }
  }
  function boton(activo) {
    ocupado = activo;
    var b = $('#ap-refresh');
    if (b) { b.disabled = activo; b.textContent = activo ? 'Actualizando…' : 'Actualizar'; }
  }
  function espera(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function seguir(inicio) {
    var t0 = Date.now();
    var ciclo = function () {
      return gh('/actions/workflows/' + FLUJO + '/runs?per_page=5').catch(function (e) {
        // Sin conexión un momento (por ejemplo, con la app en segundo plano): se vuelve a intentar.
        if (e.status) throw e;
        return {workflow_runs: null};
      }).then(function (r) {
        if (r.workflow_runs === null) {
          if (Date.now() - t0 > 30 * 60000) return null;
          return espera(15000).then(ciclo);
        }
        var run = (r.workflow_runs || []).filter(function (x) { return x.event !== 'push' && Date.parse(x.created_at) >= inicio; })[0];
        if (run && run.status === 'completed') return run;
        var min = Math.max(0, Math.round((Date.now() - (run ? Date.parse(run.created_at) : t0)) / 60000));
        estado('Recalculando las 503 compañías (' + min + ' min). Suele tardar unos 5 minutos; puedes salir de la app.', 'info');
        if (Date.now() - t0 > 30 * 60000) return null;
        return espera(15000).then(ciclo);
      });
    };
    return ciclo();
  }

  function actualizar() {
    if (ocupado) return;
    var a = ajustes();
    if (!a.token || !repo()) {
      estado('Cargando los últimos datos…', 'info');
      cargar().then(function () {
        estado('Datos recargados. Para recalcularlos al momento, añade tu token en Ajustes (⚙).', 'info');
      });
      return;
    }
    boton(true);
    var inicio = Date.now() - 10000;
    gh('/actions/workflows/' + FLUJO + '/runs?per_page=5').then(function (r) {
      var activo = (r.workflow_runs || []).filter(function (x) { return x.status !== 'completed'; })[0];
      if (activo) { inicio = Date.parse(activo.created_at) - 1000; return null; }
      return gh('/actions/workflows/' + FLUJO + '/dispatches', {method: 'POST', body: JSON.stringify({ref: a.rama || 'main'}), headers: {'Content-Type': 'application/json'}});
    }).then(function () {
      estado('Actualización en marcha: tarda unos 5 minutos. Puedes salir de la app.', 'info');
      return espera(8000).then(function () { return seguir(inicio); });
    }).then(function (run) {
      if (!run) { estado('La actualización sigue en marcha. Vuelve en unos minutos y pulsa Actualizar.', 'info'); return; }
      if (run.conclusion !== 'success') { estado('La actualización ha fallado; siguen los datos anteriores.', 'error', run.html_url); return; }
      return cargar().then(function () { estado('Datos actualizados.', 'ok'); setTimeout(function () { if (!ocupado) estado(''); }, 6000); });
    }).catch(function (e) {
      var acceso = e.status === 401 || e.status === 403 || e.status === 404;
      estado(acceso ? 'GitHub no acepta el acceso: revisa el repositorio y el token en Ajustes (⚙).'
        : !e.status ? 'No hay conexión con GitHub. Comprueba que tienes internet y vuelve a pulsar Actualizar: si ya estaba en marcha, seguirá por donde iba.'
        : 'No se pudo actualizar: ' + e.message, 'error');
    }).then(function () { boton(false); });
  }

  function abrirAjustes() {
    var d = $('#ap-dlg'), a = ajustes();
    $('#ap-repo').value = a.repo || repoPorDefecto();
    $('#ap-token').value = a.token || '';
    $('#ap-dlg-msg').textContent = '';
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function cerrarAjustes() { var d = $('#ap-dlg'); if (d.close) d.close(); else d.removeAttribute('open'); }

  document.addEventListener('DOMContentLoaded', function () {
    $('#ap-refresh').addEventListener('click', actualizar);
    $('#ap-ajustes').addEventListener('click', abrirAjustes);
    $('#ap-cancelar').addEventListener('click', cerrarAjustes);
    $('#ap-borrar').addEventListener('click', function () { var a = ajustes(); delete a.token; guardar(a); $('#ap-token').value = ''; $('#ap-dlg-msg').textContent = 'Token borrado de este móvil.'; });
    $('#ap-guardar').addEventListener('click', function () {
      var a = ajustes();
      a.repo = $('#ap-repo').value.trim();
      var t = $('#ap-token').value.trim();
      if (t) a.token = t; else delete a.token;
      guardar(a);
      $('#ap-dlg-msg').textContent = 'Comprobando…';
      if (!a.token || !repo()) { cerrarAjustes(); return; }
      gh('').then(function () { cerrarAjustes(); estado('Acceso guardado. Pulsa Actualizar para recalcular los datos.', 'ok'); cargar(); })
        .catch(function (e) { $('#ap-dlg-msg').textContent = e.status === 404 ? 'No encuentro ese repositorio con este token.' : e.status === 401 ? 'El token no es válido o ha caducado.' : 'Error: ' + e.message; });
    });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && !ocupado) cargar(); });
    cargar();
    if (!EN_APP && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  });
})();
