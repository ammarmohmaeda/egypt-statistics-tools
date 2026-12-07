/* الأداة ١: خريطة إحصائية لمحافظات مصر */
(function () {
  'use strict';
  var data = window.GOV_DATA;
  if (!data || !window.StatsCore) return;
  var S = window.StatsCore;

  var svg = document.getElementById('map-svg');
  var holder = document.getElementById('map-holder');
  var tip = document.getElementById('map-tip');
  var legendEl = document.getElementById('map-legend');
  var statsEl = document.getElementById('map-stats');
  var detailEl = document.getElementById('map-detail');
  var select = document.getElementById('map-indicator');
  var govSelect = document.getElementById('map-select-gov');
  if (!svg || !select) return;

  function fmtInt(n) { return Math.round(n).toLocaleString('en-US'); }
  function fmt2(n) { return n.toFixed(2); }

  var INDICATORS = {
    pop23: {
      label: 'عدد السكان (تقدير ٢٠٢٣)', unit: 'نسمة',
      get: function (p) { return p.p23; },
      fmt: function (v) { return fmtInt(v); }
    },
    growth: {
      label: 'معدل النمو السكاني ٢٠١٧–٢٠٢٣', unit: '%',
      get: function (p) { return (p.p23 / p.p17 - 1) * 100; },
      fmt: function (v) { return v.toFixed(1) + '%'; }
    },
    density: {
      label: 'الكثافة السكانية', unit: 'نسمة لكل كم²',
      get: function (p) { return p.p23 / p.area; },
      fmt: function (v) { return fmtInt(v); }
    }
  };

  var COLORS = ['#e6eff7', '#c3d9eb', '#8fbad8', '#4e8fb8', '#1b5680'];
  var state = { indicator: 'pop23', selected: null };

  /* ---------- إسقاط ميركاتور ---------- */
  var W = 1000, H = 900, PAD = 12;
  function mercY(lat) {
    return Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2)) * 180 / Math.PI;
  }
  var minLon = Infinity, maxLon = -Infinity, minY = Infinity, maxY = -Infinity;

  function polysOf(f) {
    return f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  }

  data.features.forEach(function (f) {
    polysOf(f).forEach(function (poly) {
      poly.forEach(function (ring) {
        ring.forEach(function (pt) {
          var lon = pt[0], lat = pt[1];
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          var y = mercY(lat);
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        });
      });
    });
  });

  var k = Math.min((W - 2 * PAD) / (maxLon - minLon), (H - 2 * PAD) / (maxY - minY));
  var offX = (W - (maxLon - minLon) * k) / 2;
  var offY = (H - (maxY - minY) * k) / 2;
  function px(lon) { return offX + (lon - minLon) * k; }
  function py(lat) { return offY + (maxY - mercY(lat)) * k; }

  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  var paths = {};
  data.features.forEach(function (f) {
    var d = polysOf(f).map(function (poly) {
      return poly.map(function (ring) {
        return 'M' + ring.map(function (pt) {
          return px(pt[0]).toFixed(1) + ' ' + py(pt[1]).toFixed(1);
        }).join('L') + 'Z';
      }).join('');
    }).join('');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('data-code', f.properties.code);
    path.setAttribute('tabindex', '0');
    path.setAttribute('role', 'button');
    path.setAttribute('aria-label', f.properties.ar);
    svg.appendChild(path);
    paths[f.properties.code] = path;
  });

  if (govSelect) {
    govSelect.innerHTML = data.features.slice()
      .sort(function (a, b) { return a.properties.ar.localeCompare(b.properties.ar, 'ar'); })
      .map(function (f) {
        return '<option value="' + f.properties.code + '">' + f.properties.ar + '</option>';
      }).join('');
    govSelect.addEventListener('change', function () { selectCode(govSelect.value); });
  }

  /* ---------- التصنيف والتلوين ---------- */
  function valuesFor(key) {
    var ind = INDICATORS[key];
    return data.features.map(function (f) {
      return { f: f, v: ind.get(f.properties) };
    });
  }

  function breaksFor(values, classes) {
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var out = [];
    for (var i = 1; i < classes; i++) out.push(S.quantile(sorted, i / classes));
    return out;
  }

  function classOf(v, breaks) {
    var i = 0;
    while (i < breaks.length && v > breaks[i]) i++;
    return i;
  }

  function render() {
    var ind = INDICATORS[state.indicator];
    var rows = valuesFor(state.indicator);
    var values = rows.map(function (r) { return r.v; });
    var breaks = breaksFor(values, COLORS.length);

    rows.forEach(function (r) {
      var path = paths[r.f.properties.code];
      path.setAttribute('fill', COLORS[classOf(r.v, breaks)]);
      path.classList.toggle('is-selected', r.f.properties.code === state.selected);
    });

    /* المفتاح */
    var minV = Math.min.apply(null, values), maxV = Math.max.apply(null, values);
    var html = '';
    for (var i = 0; i < COLORS.length; i++) {
      var lo = i === 0 ? minV : breaks[i - 1];
      var hi = i === COLORS.length - 1 ? maxV : breaks[i];
      var text = i === 0 ? ('≤ ' + ind.fmt(hi))
        : (i === COLORS.length - 1 ? ('> ' + ind.fmt(lo))
          : (ind.fmt(lo) + ' – ' + ind.fmt(hi)));
      html += '<span class="legend-item"><span class="legend-swatch" style="background:' + COLORS[i] +
        '"></span><span dir="ltr">' + text + '</span></span>';
    }
    legendEl.innerHTML = html;

    /* لوحة الإحصاءات */
    var d = S.describe(values);
    var top = rows.slice().sort(function (a, b) { return b.v - a.v; })[0];
    var bottom = rows.slice().sort(function (a, b) { return a.v - b.v; })[0];
    var unitNote = ind.unit === '%' ? '' : ' ' + ind.unit;
    statsEl.innerHTML =
      '<h3>لوحة الإحصاءات — ' + ind.label + '</h3>' +
      '<dl class="stats-grid">' +
      cell('عدد المحافظات', d.n + '') +
      cell('المتوسط <span class="en">Mean</span>', ind.fmt(d.mean) + unitNote) +
      cell('الوسيط <span class="en">Median</span>', ind.fmt(d.median) + unitNote) +
      cell('الانحراف المعياري <span class="en">SD</span>', ind.fmt(d.sd) + unitNote) +
      cell('معامل الاختلاف <span class="en">CV</span>', isFinite(d.cv) ? d.cv.toFixed(1) + '%' : '—') +
      cell('المدى <span class="en">Range</span>', ind.fmt(d.range) + unitNote) +
      cell('أعلى محافظة', top.f.properties.ar + ' <small>' + ind.fmt(top.v) + '</small>') +
      cell('أدنى محافظة', bottom.f.properties.ar + ' <small>' + ind.fmt(bottom.v) + '</small>') +
      '</dl>' +
      '<p class="note">المتوسط هنا غير مرجّح: كل محافظة قيمة واحدة مهما كان حجمها. ' +
      'هذا يختلف عن متوسط الفرد في مصر كلها.</p>';

    renderDetail();
  }

  function cell(term, value) {
    return '<div><dt>' + term + '</dt><dd>' + value + '</dd></div>';
  }

  function renderDetail() {
    var code = state.selected;
    var f = data.features.filter(function (x) { return x.properties.code === code; })[0];
    if (!f) {
      detailEl.innerHTML = '<h3>المحافظة</h3><p class="empty">اضغط أي محافظة على الخريطة لعرض أرقامها.</p>';
      return;
    }
    var p = f.properties;
    var total = data.features.reduce(function (a, x) { return a + x.properties.p23; }, 0);
    var rank = data.features.slice()
      .sort(function (a, b) { return b.properties.p23 - a.properties.p23; })
      .findIndex(function (x) { return x.properties.code === code; }) + 1;
    var growth = (p.p23 / p.p17 - 1) * 100;
    var density = p.p23 / p.area;
    detailEl.innerHTML =
      '<h3>المحافظة المختارة</h3>' +
      '<div class="detail-name"><strong>' + p.ar + '</strong><span class="en">' + p.en + '</span></div>' +
      '<dl class="stats-grid">' +
      cell('السكان ٢٠٢٣', fmtInt(p.p23)) +
      cell('السكان ٢٠١٧', fmtInt(p.p17)) +
      cell('النمو ٢٠١٧–٢٠٢٣', growth.toFixed(1) + '%') +
      cell('الكثافة', fmtInt(density) + ' نسمة لكل كم²') +
      cell('المساحة (من الحدود)', fmtInt(p.area) + ' كم²') +
      cell('نصيبها من سكان مصر', (p.p23 / total * 100).toFixed(2) + '%') +
      cell('ترتيبها بالسكان', rank + ' من ' + data.features.length) +
      '</dl>';
  }

  function showTip(evt, f) {
    var ind = INDICATORS[state.indicator];
    var p = f.properties;
    tip.hidden = false;
    tip.innerHTML = '<strong>' + p.ar + '</strong><br>' + ind.fmt(ind.get(p)) +
      (ind.unit === '%' ? '' : ' ' + ind.unit);
    var rect = holder.getBoundingClientRect();
    tip.style.left = (evt.clientX - rect.left) + 'px';
    tip.style.top = (evt.clientY - rect.top) + 'px';
  }

  svg.addEventListener('mousemove', function (evt) {
    var t = evt.target;
    if (t && t.tagName === 'path' && t.getAttribute('data-code')) {
      var f = data.features.filter(function (x) {
        return x.properties.code === t.getAttribute('data-code');
      })[0];
      if (f) showTip(evt, f);
    } else {
      tip.hidden = true;
    }
  });
  svg.addEventListener('mouseleave', function () { tip.hidden = true; });

  function selectCode(code) {
    state.selected = code;
    if (govSelect) govSelect.value = code;
    Object.keys(paths).forEach(function (c) {
      paths[c].classList.toggle('is-selected', c === code);
    });
    renderDetail();
  }

  svg.addEventListener('click', function (evt) {
    var t = evt.target;
    if (t && t.tagName === 'path' && t.getAttribute('data-code')) {
      selectCode(t.getAttribute('data-code'));
    }
  });
  svg.addEventListener('keydown', function (evt) {
    var t = evt.target;
    if ((evt.key === 'Enter' || evt.key === ' ') && t && t.getAttribute &&
        t.getAttribute('data-code')) {
      evt.preventDefault();
      selectCode(t.getAttribute('data-code'));
    }
  });

  select.addEventListener('change', function () {
    state.indicator = select.value;
    render();
  });

  state.selected = 'EG-C';
  if (govSelect) govSelect.value = state.selected;
  render();
})();
