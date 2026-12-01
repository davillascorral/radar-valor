// Umbrales del aviso y de la calidad: los mismos que usa el cálculo diario.
const U = {calidad: 4, dto: 15, roe: 15, margen: 10, deuda: 1, benef: 100};
const raiz = document.getElementById('dash-root') || document;
const nf = (d) => new Intl.NumberFormat('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false});
const F0 = nf(0), F1 = nf(1), F2 = nf(2);
const UNA = ['per', 'per_fwd', 'per_hist', 'per_sector', 'fwd_sector', 'fwd', 'per_med', 'fwd_med', 'roe', 'margen', 'cap', 'div_rent', 'div_rent_5a'];
const SIGNO = ['dto_hist', 'dto_sector', 'bpa_crec', 'potencial', 'var_1m', 'var_3m', 'var_6m', 'var_12m', 'dto_max', 'bpa_12m', 'bpa_est_crec', 'ventas_est_crec'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function texto(campo, v) {
  if (v === null || v === undefined || v === '') return '—';
  if (campo === 'desde' || campo === 'fecha' || campo === 'ins_ultima' || campo === 'resultados' || campo === 'div_ex') { const p = String(v).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(v); }
  if (typeof v !== 'number') return String(v);
  if (UNA.includes(campo)) return F1.format(v);
  if (['precio', 'deuda', 'objetivo', 'obj_min', 'obj_max', 'bpa_est', 'ins_compra_m', 'ins_ventas_m', 'div_anual'].includes(campo)) return F2.format(v);
  if (SIGNO.includes(campo)) return (v > 0 ? '+' : '') + F0.format(v);
  return F0.format(v);
}
function clase(campo, v) {
  if (campo === 'senal') return v === 'Barata' ? 'rv-badge rv-ok' : v === 'Vigilar' ? 'rv-badge rv-warn' : '';
  if ((campo === 'dto_hist' || campo === 'dto_sector') && typeof v === 'number') return v < 0 ? 'rv-ok' : v > 0 ? 'rv-bad' : '';
  if ((campo === 'ins_compras' || campo === 'ins_compra_m') && typeof v === 'number' && v > 0) return 'rv-ok';
  if (campo === 'causa') return v === 'Negocio' ? 'rv-badge rv-bad' : v === 'Externa' ? 'rv-badge rv-ok' : v ? 'rv-badge rv-warn' : '';
  if (['potencial', 'var_1m', 'var_3m', 'var_6m', 'var_12m', 'dto_max', 'bpa_12m', 'bpa_est_crec', 'ventas_est_crec'].includes(campo) && typeof v === 'number') return v > 0 ? 'rv-ok' : v < 0 ? 'rv-bad' : '';
  return '';
}
const IZQ = ['ticker', 'nombre', 'sector', 'senal', 'causa', 'consenso'];

// Resumen del índice y de cada sector, calculados a partir de la lista de compañías.
dash.calc('resumen', {
  inputs: ['acciones'],
  title: 'Resumen del índice',
  description: 'Número de avisos y PER mediano de todas las compañías.',
  fn: (acciones) => {
    if (!acciones.length) return [];
    const mediana = (campo) => { const m = d3.median(acciones, (r) => (typeof r[campo] === 'number' ? r[campo] : undefined)); return m === undefined ? null : Math.round(m * 10) / 10; };
    return [{
      baratas: acciones.filter((r) => r.senal === 'Barata').length,
      vigilar: acciones.filter((r) => r.senal === 'Vigilar').length,
      total: acciones.length,
      per_med: mediana('per'),
      fwd_med: mediana('per_fwd'),
      fecha: acciones[0].fecha,
    }];
  },
});
dash.calc('sectores', {
  inputs: ['acciones'],
  title: 'Sectores',
  description: 'Compañías, PER mediano y avisos de cada sector.',
  fn: (acciones) => d3.groups(acciones, (r) => r.sector).map(([sector, filas]) => ({
    sector,
    n: filas.length,
    per: filas[0].per_sector,
    fwd: filas[0].fwd_sector,
    baratas: filas.filter((r) => r.senal === 'Barata').length,
    vigilar: filas.filter((r) => r.senal === 'Vigilar').length,
  })).sort((a, b) => d3.ascending(a.sector, b.sector)),
});

function filasDe(id) { const d = dash.data(id); return d.status === 'ok' && Array.isArray(d.data) ? d.data : null; }

function elegida() {
  const acciones = filasDe('acciones');
  if (!acciones || !acciones.length) return null;
  const avisos = filasDe('avisos');
  const t = dash.params().sel || (avisos && avisos[0] ? avisos[0].ticker : acciones[0].ticker);
  return acciones.find((r) => r.ticker === t) || acciones[0];
}

function lista() {
  const acciones = filasDe('acciones');
  if (!acciones) return null;
  const p = dash.params();
  const q = String(p.q || '').trim().toLowerCase();
  const o = p.orden || 'senal';
  const mayor = o === 'calidad' || o === 'cap' || o === 'potencial' || o === 'ins_compra_m' || o === 'div_rent';
  const rango = (r) => (r.senal === 'Barata' ? 0 : r.senal === 'Vigilar' ? 1 : 2);
  return acciones.filter((r) => (!p.sector || r.sector === p.sector) && (!p.senal || r.senal === p.senal)
    && (!q || String(r.ticker).toLowerCase().includes(q) || String(r.nombre).toLowerCase().includes(q)))
    .sort((x, y) => {
      const a = o === 'senal' ? rango(x) : x[o], b = o === 'senal' ? rango(y) : y[o];
      if (a == null && b == null) return 0;
      if (a == null) return 1;
      if (b == null) return -1;
      return (typeof a === 'string' ? a.localeCompare(String(b)) : mayor ? b - a : a - b) || (x.dto_hist == null ? 1 : y.dto_hist == null ? -1 : x.dto_hist - y.dto_hist);
    });
}
const TOPE = 40;

function pintarFilas(cuerpo, filas, clave, activa) {
  const tabla = cuerpo.closest('table');
  if (!tabla || !filas) { cuerpo.replaceChildren(); return; }
  const campos = Array.from(tabla.querySelectorAll('thead th')).map((th) => th.dataset.field);
  const trozo = document.createDocumentFragment();
  for (const r of filas) {
    const tr = document.createElement('tr');
    tr.dataset.key = String(r[clave]);
    if (activa && r[clave] === activa) tr.className = 'rv-sel';
    for (const c of campos) {
      const td = document.createElement('td');
      const v = c ? r[c] : null;
      const cl = [IZQ.includes(c) ? 'rv-l' : '', c === 'nombre' ? 'rv-nombre' : '', c === 'ticker' ? 'rv-ticker' : ''].filter(Boolean);
      if (c === 'senal' || c === 'causa') {
        if (v) { const s = document.createElement('span'); s.className = clase(c, v); s.textContent = v; td.append(s); }
      } else {
        td.textContent = texto(c, v);
        const k = clase(c, v);
        if (k) cl.push(k);
      }
      if (cl.length) td.className = cl.join(' ');
      tr.append(td);
    }
    trozo.append(tr);
  }
  cuerpo.replaceChildren(trozo);
}
function alTocar(cuerpo, hacer) {
  cuerpo.onclick = (ev) => { const tr = ev.target.closest('tr'); if (tr && tr.dataset.key) hacer(tr.dataset.key); };
}
function verFicha(ticker) {
  dash.setParams({sel: ticker});
  const f = raiz.querySelector('#ficha');
  if (f && f.scrollIntoView) f.scrollIntoView({behavior: 'smooth', block: 'start'});
}

dash.draw('filas-avisos', (el) => {
  const sel = elegida();
  pintarFilas(el, filasDe('avisos'), 'ticker', sel && sel.ticker);
  alTocar(el, verFicha);
});
dash.draw('filas', (el) => {
  const todas = lista();
  const sel = elegida();
  pintarFilas(el, todas && (dash.params().todas ? todas : todas.slice(0, TOPE)), 'ticker', sel && sel.ticker);
  alTocar(el, verFicha);
});
dash.draw('filas-sectores', (el) => {
  pintarFilas(el, filasDe('sectores'), 'sector', dash.params().sector);
  alTocar(el, (sector) => {
    dash.setParams({sector: dash.params().sector === sector ? '' : sector, todas: false});
    const c = raiz.querySelector('#companias');
    if (c && c.scrollIntoView) c.scrollIntoView({behavior: 'smooth', block: 'start'});
  });
});
dash.draw('sel-sector', (sel) => {
  const s = filasDe('sectores') || [];
  sel.replaceChildren(new Option('Todos los sectores', ''), ...s.map((r) => new Option(r.sector)));
  sel.value = dash.params().sector || '';
  sel.onchange = () => dash.setParams({sector: sel.value || '', todas: false});
});

dash.draw('res', (el) => {
  const d = filasDe('resumen');
  el.textContent = d && d[0] ? texto(el.dataset.field, d[0][el.dataset.field]) : '—';
});
dash.draw('top', (el) => {
  const d = filasDe('avisos');
  el.textContent = d && d[0] ? texto(el.dataset.field, d[0][el.dataset.field]) : '—';
});
dash.draw('umbral', (el) => { el.textContent = F0.format(U[el.dataset.u]); });

function marca(r, campo) {
  const s = document.createElement('span');
  s.dataset.source = 'acciones';
  s.dataset.field = campo;
  s.dataset.where = 'ticker=' + String(r.ticker).replace(/[%&=]/g, encodeURIComponent);
  s.textContent = texto(campo, r[campo]);
  return s;
}
dash.draw('f', (el) => {
  const r = elegida();
  const c = el.dataset.campo;
  if (!r) { el.textContent = c === 'senal' ? '' : '—'; return; }
  if (c === 'senal' && !r.senal) { el.replaceChildren(); return; }
  const s = marca(r, c);
  const k = clase(c, r[c]);
  if (k) s.className = k;
  el.replaceChildren(s);
});
dash.draw('crit', (el) => {
  const r = elegida();
  const c = el.dataset.campo;
  if (!r) { el.textContent = '—'; return; }
  const v = r[c];
  const s = marca(r, c);
  if (typeof v === 'number') {
    const pasa = c === 'roe' ? v >= U.roe : c === 'margen' ? v >= U.margen : c === 'deuda' ? v <= U.deuda : c === 'benef_pos' ? v >= U.benef : v > 0;
    s.className = pasa ? 'rv-ok' : 'rv-bad';
  }
  el.replaceChildren(s);
});

function nota() {
  const r = elegida();
  const c = filasDe('comentarios');
  return r && c ? c.find((x) => x.ticker === r.ticker) || null : null;
}
dash.draw('c', (el) => {
  const k = nota();
  const c = el.dataset.campo;
  if (!k) { el.replaceChildren(); return; }
  if (c === 'fuentes') {
    const hijos = [];
    [[k.fuente1, k.url1], [k.fuente2, k.url2]].forEach(([t, u]) => {
      if (typeof u !== 'string' || !u.startsWith('https://')) return;
      const a = document.createElement('a');
      a.href = u;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = t || u;
      if (hijos.length) hijos.push(document.createTextNode(' · '));
      hijos.push(a);
    });
    el.replaceChildren(...hijos);
    return;
  }
  const s = document.createElement('span');
  s.dataset.source = 'comentarios';
  s.dataset.field = c;
  s.dataset.where = 'ticker=' + String(k.ticker).replace(/[%&=]/g, encodeURIComponent);
  s.textContent = texto(c, k[c]);
  const cl = clase(c, k[c]);
  if (cl) s.className = cl;
  el.replaceChildren(s);
});

dash.draw('grafico', (el) => {
  const r = elegida();
  const modo = dash.params().graf === 'precio' ? 'precio' : 'per';
  const serie = r ? (modo === 'precio' ? r.precios : r.hist) : null;
  const vals = typeof serie === 'string' ? serie.split(',').map((x) => (x === '' ? null : +x)) : [];
  const puntos = vals.map((v, i) => ({i, v})).filter((p) => p.v !== null && isFinite(p.v));
  if (!r || puntos.length < 2) { el.replaceChildren(); return; }
  const n = vals.length;
  const f = String(r.fecha || '').split('-');
  const m0 = (+f[0]) * 12 + (+f[1] - 1); // mes del dato; el último cierre mensual es el mes anterior
  const mes = (i) => { const m = m0 - (n - i); return {a: Math.floor(m / 12), m: ((m % 12) + 12) % 12}; };
  const ancho = Math.max(260, el.clientWidth || 320), alto = 230;
  const hoyV = modo === 'precio' ? r.precio : r.per;
  const refs = (modo === 'precio' ? [hoyV] : [r.per_hist, r.per_sector, hoyV]).filter((v) => typeof v === 'number');
  const y = d3.scaleLinear().domain([0, d3.max(puntos.map((p) => p.v).concat(refs)) * 1.08]).nice(4);
  const svg = d3.create('svg').attr('viewBox', '0 0 ' + ancho + ' ' + alto).attr('width', '100%').attr('role', 'img')
    .attr('aria-label', (modo === 'precio' ? 'Precio de ' : 'PER de ') + r.nombre + ' a cierre de cada mes en los últimos 5 años');
  const tip = document.createElement('div');
  tip.className = 'rv-tip';
  tip.hidden = true;
  el.replaceChildren(svg.node(), tip);
  const marcasY = y.ticks(4);
  const tY = svg.append('g').selectAll('text').data(marcasY).join('text').attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text((d) => F0.format(d));
  let izq = 0;
  tY.each(function () { izq = Math.max(izq, this.getComputedTextLength ? this.getComputedTextLength() : 18); });
  const M = {a: 10, d: 14, b: 24, i: Math.ceil(izq) + 10};
  const x = d3.scaleLinear().domain([0, n]).range([M.i, ancho - M.d]);
  y.range([alto - M.b, M.a]);
  tY.attr('x', M.i - 6).attr('y', (d) => y(d));
  svg.append('g').selectAll('line').data(marcasY).join('line').attr('x1', M.i).attr('x2', ancho - M.d)
    .attr('y1', (d) => y(d)).attr('y2', (d) => y(d)).style('stroke', 'var(--cds-chart-grid)');
  const anios = d3.range(n).filter((i) => mes(i).m === 0);
  let ultimo = -1e9;
  svg.append('g').selectAll('text').data(anios).join('text').attr('y', alto - 6).attr('text-anchor', 'middle')
    .attr('x', (i) => x(i)).text((i) => mes(i).a)
    .each(function (i) { if (x(i) - ultimo < 44) this.remove(); else ultimo = x(i); });
  const ref = (v, color, raya) => {
    if (typeof v !== 'number') return;
    svg.append('line').attr('x1', M.i).attr('x2', ancho - M.d).attr('y1', y(v)).attr('y2', y(v))
      .style('stroke', color).style('stroke-width', 1.5).style('stroke-dasharray', raya);
  };
  if (modo === 'per') {
    ref(r.per_hist, 'var(--cds-chart-reference)', '6 4');
    ref(r.per_sector, dash.colors[1], '2 4');
  }
  svg.append('path').attr('fill', 'none').style('stroke', dash.colors[0]).style('stroke-width', 2)
    .attr('d', d3.line().defined((v) => v !== null && isFinite(v)).x((v, i) => x(i)).y((v) => y(v))(vals));
  if (typeof hoyV === 'number') svg.append('circle').attr('cx', x(n)).attr('cy', y(hoyV)).attr('r', 4.5).style('fill', dash.colors[0]);
  const foco = svg.append('circle').attr('r', 4).style('fill', 'var(--color-bg)').style('stroke', dash.colors[0]).style('stroke-width', 2).style('display', 'none');
  const mover = (ev) => {
    const caja = svg.node().getBoundingClientRect();
    const px = (ev.clientX - caja.left) * (ancho / (caja.width || ancho));
    const hoy = typeof hoyV === 'number' ? [{i: n, v: hoyV}] : [];
    const p = d3.least(puntos.concat(hoy), (q) => Math.abs(x(q.i) - px));
    if (!p) return;
    foco.style('display', null).attr('cx', x(p.i)).attr('cy', y(p.v));
    const cu = mes(p.i);
    tip.textContent = (p.i === n ? 'Hoy' : MESES[cu.m] + ' ' + cu.a) + (modo === 'precio' ? ' · ' + F2.format(p.v) + ' $' : ' · PER ' + F1.format(p.v));
    tip.hidden = false;
    const esc = (caja.width || ancho) / ancho;
    const tx = Math.min(Math.max(0, x(p.i) * esc - tip.offsetWidth / 2), Math.max(0, (caja.width || ancho) - tip.offsetWidth));
    tip.style.left = tx + 'px';
    tip.style.top = Math.max(0, y(p.v) * esc - 34) + 'px';
  };
  svg.on('pointermove', mover).on('pointerdown', mover)
    .on('pointerleave', () => { tip.hidden = true; foco.style('display', 'none'); });
});

// Controles fijos: solo escuchan y cambian el filtro.
raiz.querySelectorAll('.rv-js-senal').forEach((s) => s.addEventListener('change', () => dash.setParams({senal: s.value, todas: false})));
raiz.querySelectorAll('.rv-js-orden').forEach((s) => s.addEventListener('change', () => dash.setParams({orden: s.value, todas: false})));
raiz.querySelectorAll('.rv-js-q').forEach((i) => i.addEventListener('input', () => dash.setParams({q: i.value, todas: false})));
raiz.querySelectorAll('.rv-js-mas').forEach((b) => b.addEventListener('click', () => dash.setParams({todas: true})));
raiz.querySelectorAll('.rv-js-graf').forEach((s) => s.addEventListener('change', () => dash.setParams({graf: s.value})));

dash.onData(() => {
  const p = dash.params();
  raiz.querySelectorAll('.rv-js-senal').forEach((s) => { s.value = p.senal || ''; });
  raiz.querySelectorAll('.rv-js-orden').forEach((s) => { s.value = p.orden || 'senal'; });
  raiz.querySelectorAll('.rv-js-q').forEach((i) => { if (document.activeElement !== i) i.value = p.q || ''; });
  const avisos = filasDe('avisos');
  const ninguno = !!avisos && avisos.length === 0;
  raiz.querySelectorAll('#frase-avisos').forEach((e) => { e.hidden = ninguno; });
  raiz.querySelectorAll('#frase-sin-avisos').forEach((e) => { e.hidden = !ninguno; });
  const todas = lista();
  raiz.querySelectorAll('.rv-js-mas').forEach((b) => { b.hidden = !todas || p.todas || todas.length <= TOPE; });
  const r = elegida();
  const modo = p.graf === 'precio' ? 'precio' : 'per';
  const serie = r ? (modo === 'precio' ? r.precios : r.hist) : null;
  const conHistoria = !r || (typeof serie === 'string' && serie.split(',').filter((x) => x !== '').length >= 2);
  raiz.querySelectorAll('.rv-solo-per').forEach((e) => { e.hidden = modo !== 'per'; });
  raiz.querySelectorAll('.rv-solo-precio').forEach((e) => { e.hidden = modo !== 'precio'; });
  raiz.querySelectorAll('.rv-js-graf').forEach((s) => { s.value = modo; });
  raiz.querySelectorAll('#sin-historia').forEach((e) => { e.hidden = conHistoria; });
  const hayNota = !!nota();
  raiz.querySelectorAll('#con-comentario').forEach((e) => { e.hidden = !hayNota; });
  raiz.querySelectorAll('#sin-comentario').forEach((e) => { e.hidden = hayNota || !r; });
  const color = {per: dash.colors[0], hist: 'var(--cds-chart-reference)', sector: dash.colors[1], hoy: dash.colors[0]};
  raiz.querySelectorAll('.rv-sw').forEach((e) => { e.style.background = color[e.dataset.serie] || ''; });
});
