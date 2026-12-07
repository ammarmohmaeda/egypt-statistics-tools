/* الأداة ٣: منحنى لورنز ومعامل جيني */
(function () {
  'use strict';
  var S = window.StatsCore;
  if (!S) return;
  var selA = document.getElementById('lor-preset-a');
  var selB = document.getElementById('lor-preset-b');
  var inA = document.getElementById('lor-input-a');
  var inB = document.getElementById('lor-input-b');
  var chart = document.getElementById('lor-chart');
  var summary = document.getElementById('lor-summary');
  var tableEl = document.getElementById('lor-table');
  if (!selA) return;

  function govRows(field) {
    return (window.GOV_DATA ? window.GOV_DATA.features : []).map(function (f) {
      return f.properties.ar + ',' + f.properties[field];
    }).join('\n');
  }

  var PRESETS = {
    gov23: { label: 'سكان محافظات مصر ٢٠٢٣ (٢٧ محافظة)', text: function () { return govRows('p23'); } },
    gov17: { label: 'سكان محافظات مصر ٢٠١٧ (٢٧ محافظة)', text: function () { return govRows('p17'); } },
    area: { label: 'مساحة المحافظات (كم²)', text: function () { return govRows('area'); } },
    income: {
      label: 'دخل شهري افتراضي — ١٠ فئات (بيانات توضيحية)',
      text: function () {
        return ['الفئة ١,1800', 'الفئة ٢,2400', 'الفئة ٣,3100', 'الفئة ٤,3900', 'الفئة ٥,4800',
          'الفئة ٦,6000', 'الفئة ٧,7500', 'الفئة ٨,9500', 'الفئة ٩,13000', 'الفئة ١٠,22000'].join('\n');
      }
    },
    custom: { label: 'إدخال يدوي', text: function () { return ''; } },
    none: { label: '— بدون —', text: function () { return ''; } }
  };

  function fillSelect(sel, def) {
    sel.innerHTML = Object.keys(PRESETS).map(function (k) {
      return '<option value="' + k + '"' + (k === def ? ' selected' : '') + '>' + PRESETS[k].label + '</option>';
    }).join('');
  }
  fillSelect(selA, 'gov23');
  fillSelect(selB, 'area');
  inA.value = PRESETS.gov23.text();
  inB.value = PRESETS.area.text();

  selA.addEventListener('change', function () {
    if (selA.value !== 'custom') inA.value = PRESETS[selA.value].text();
    render();
  });
  selB.addEventListener('change', function () {
    if (selB.value !== 'custom') inB.value = PRESETS[selB.value].text();
    render();
  });

  var W = 560, H = 560, L = 74, R = 26, T = 26, B = 78;
  function sx(f) { return L + f * (W - L - R); }
  function sy(l) { return (H - B) - l * (H - T - B); }

  var COLORS = { A: '#14507a', B: '#b4472c' };

  function series(text, color) {
    var rows = S.parseLabelledList(text);
    if (rows.length < 2) return null;
    var lz = S.lorenz(rows.map(function (r) { return r.value; }));
    if (!lz) return null;
    lz.rows = rows;
    lz.color = color;
    return lz;
  }

  function drawCurve(lz, color, dashed) {
    var pts = lz.points.map(function (p) {
      return sx(p.F).toFixed(1) + ',' + sy(p.L).toFixed(1);
    }).join(' ');
    var area = 'M' + sx(0) + ' ' + sy(0) + ' L' + lz.points.map(function (p) {
      return sx(p.F).toFixed(1) + ' ' + sy(p.L).toFixed(1);
    }).join(' L') + ' L' + sx(1) + ' ' + sy(1) + ' Z';
    return '<path d="' + area + '" fill="' + color + '" fill-opacity="0.07" stroke="none"/>' +
      '<polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="' +
      (dashed ? '2' : '2.4') + '"' + (dashed ? ' stroke-dasharray="6 5"' : '') + '/>';
  }

  function render() {
    var A = series(inA.value, COLORS.A);
    var B = series(inB.value, COLORS.B);

    if (!A && !B) {
      chart.innerHTML = '<p class="empty">أدخل قيمتين على الأقل في أحد التوزيعين.</p>';
      summary.innerHTML = '';
      tableEl.innerHTML = '';
      return;
    }

    var parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="منحنى لورنز">');
    /* شبكة */
    for (var i = 0; i <= 4; i++) {
      var f = i / 4;
      parts.push('<line x1="' + sx(f) + '" y1="' + T + '" x2="' + sx(f) + '" y2="' + sy(0) +
        '" stroke="#eef2f6"/>');
      parts.push('<line x1="' + L + '" y1="' + sy(f) + '" x2="' + sx(1) + '" y2="' + sy(f) +
        '" stroke="#eef2f6"/>');
      parts.push('<text x="' + sx(f) + '" y="' + (sy(0) + 22) +
        '" text-anchor="middle" font-size="11" fill="#5c6f7c">' + (f * 100) + '%</text>');
      parts.push('<text x="' + (L - 10) + '" y="' + (sy(f) + 4) +
        '" text-anchor="end" font-size="11" fill="#5c6f7c">' + (f * 100) + '%</text>');
    }
    /* الإطار */
    parts.push('<rect x="' + L + '" y="' + T + '" width="' + (W - L - R) + '" height="' +
      (H - T - B) + '" fill="none" stroke="#c9d6e0"/>');
    /* خط المساواة */
    parts.push('<line x1="' + sx(0) + '" y1="' + sy(0) + '" x2="' + sx(1) + '" y2="' + sy(1) +
      '" stroke="#8fa3b3" stroke-width="1.4" stroke-dasharray="7 6"/>');
    parts.push('<text x="' + (sx(0.60)) + '" y="' + (sy(0.60) - 12) +
      '" font-size="11" fill="#8fa3b3" transform="rotate(-45 ' + sx(0.60) + ' ' + sy(0.60) +
      ')">خط المساواة</text>');

    if (A) parts.push(drawCurve(A, COLORS.A, false));
    if (B) parts.push(drawCurve(B, COLORS.B, false));

    /* عناوين المحاور */
    parts.push('<text x="' + ((L + sx(1)) / 2) + '" y="' + (H - 26) +
      '" text-anchor="middle" font-size="12" fill="#14232e">النسبة التراكمية من الوحدات</text>');
    parts.push('<text x="' + 18 + '" y="' + ((T + sy(0)) / 2) +
      '" text-anchor="middle" font-size="12" fill="#14232e" transform="rotate(-90 18 ' +
      ((T + sy(0)) / 2) + ')">النسبة التراكمية من الإجمالي</text>');
    parts.push('</svg>');
    chart.innerHTML = parts.join('');

    var html = '<div class="gini-row">';
    if (A) {
      html += '<div class="gini-box"><div class="label">معامل جيني — (أ) ' +
        (selA.value === 'custom' ? '' : PRESETS[selA.value].label) + '</div>' +
        '<div class="val" style="color:' + COLORS.A + '">' + A.gini.toFixed(3) + '</div>' +
        '<div class="meta">عدد الوحدات: ' + A.n + ' · الإجمالي: ' +
        A.total.toLocaleString('en-US') + '</div></div>';
    }
    if (B) {
      html += '<div class="gini-box"><div class="label">معامل جيني — (ب) ' +
        (selB.value === 'custom' ? '' : PRESETS[selB.value].label) + '</div>' +
        '<div class="val" style="color:' + COLORS.B + '">' + B.gini.toFixed(3) + '</div>' +
        '<div class="meta">عدد الوحدات: ' + B.n + ' · الإجمالي: ' +
        B.total.toLocaleString('en-US') + '</div></div>';
    }
    html += '</div>';

    if (A && B) {
      var diff = A.gini - B.gini;
      var more = diff > 0 ? '(أ)' : '(ب)';
      html += '<p class="note">' + (Math.abs(diff) < 0.005
        ? 'التوزيعان متقاربان في درجة التركز: الفارق بين معاملي جيني أقل من 0.005.'
        : 'التوزيع ' + more + ' أكثر تركزاً، والفارق بين المعاملين ' +
          Math.abs(diff).toFixed(3) + '.') +
        ' معامل جيني = 0 يعني توزيعاً متساوياً تماماً، و= 1 يعني تركزاً كاملاً في وحدة واحدة.</p>';
    } else {
      html += '<p class="note">معامل جيني = 0 يعني توزيعاً متساوياً تماماً، و= 1 يعني تركزاً كاملاً في وحدة واحدة.</p>';
    }
    summary.innerHTML = html;

    /* الجدول */
    function tableFor(lz, name) {
      var rows = lz.points.slice(1).map(function (p, i) {
        var label = lz.rows.slice().sort(function (a, b) { return a.value - b.value; })[i].label;
        return '<tr><td>' + label + '</td><td>' + p.value.toLocaleString('en-US') +
          '</td><td>' + (p.F * 100).toFixed(1) + '%</td><td>' + (p.L * 100).toFixed(1) + '%</td></tr>';
      }).join('');
      return '<h4>' + name + '</h4><table><thead><tr><th>الوحدة</th><th>القيمة</th>' +
        '<th>تراكمي الوحدات</th><th>تراكمي الإجمالي</th></tr></thead><tbody>' + rows + '</tbody></table>';
    }
    var t = '';
    if (A) t += tableFor(A, 'التوزيع (أ)');
    if (B) t += tableFor(B, 'التوزيع (ب)');
    tableEl.innerHTML = t;
  }

  var timer = null;
  function debounced() { clearTimeout(timer); timer = setTimeout(render, 180); }
  inA.addEventListener('input', function () { selA.value = 'custom'; debounced(); });
  inB.addEventListener('input', function () { selB.value = 'custom'; debounced(); });

  render();
})();
