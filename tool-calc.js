/* الأداة ٢: حاسبة الإحصاء الوصفي وكشف الشواذ */
(function () {
  'use strict';
  var S = window.StatsCore;
  if (!S) return;
  var input = document.getElementById('calc-input');
  var results = document.getElementById('calc-results');
  var boxEl = document.getElementById('calc-boxplot');
  var outEl = document.getElementById('calc-outliers');
  var countEl = document.getElementById('calc-count');
  var zSel = document.getElementById('calc-zthr');
  if (!input) return;

  var SAMPLE = '1050\n1180\n1240\n1290\n1310\n1355\n1400\n1460\n1520\n1580\n1640\n1720\n1810\n1950\n2100\n2400\n3120';

  function fmt(n) {
    if (!isFinite(n)) return '—';
    var a = Math.abs(n);
    var dec = a >= 1000 ? 0 : (a >= 10 ? 2 : 3);
    return n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function fmtRaw(n) {
    if (!isFinite(n)) return '—';
    return (Math.round(n * 1e6) / 1e6).toLocaleString('en-US', { maximumFractionDigits: 6 });
  }

  function niceTicks(min, max, count) {
    var span = (max - min) || Math.abs(max) || 1;
    var raw = span / count;
    var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var norm = raw / mag;
    var mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
    var step = mult * mag;
    var ticks = [];
    for (var v = Math.ceil(min / step) * step; v <= max + step * 1e-6; v += step) {
      ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    }
    return { ticks: ticks, step: step };
  }

  function boxPlot(d, zFlags, iqrFlags) {
    var W = 760, H = 230, L = 46, R = 22, axisY = 178, boxTop = 62, boxBot = 148, midY = 105;
    var lo = d.min, hi = d.max;
    var span = (hi - lo) || 1;
    var padv = span * 0.06;
    lo -= padv; hi += padv;
    function x(v) { return L + ((v - lo) / (hi - lo)) * (W - L - R); }

    var t = niceTicks(lo, hi, 5);
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="رسم صندوقي للبيانات">');

    /* محور */
    parts.push('<line x1="' + L + '" y1="' + axisY + '" x2="' + (W - R) + '" y2="' + axisY +
      '" stroke="#c9d6e0" stroke-width="1"/>');
    t.ticks.forEach(function (v) {
      var xx = x(v).toFixed(1);
      parts.push('<line x1="' + xx + '" y1="' + axisY + '" x2="' + xx + '" y2="' + (axisY + 6) +
        '" stroke="#c9d6e0"/>');
      parts.push('<text x="' + xx + '" y="' + (axisY + 22) +
        '" text-anchor="middle" font-size="11" fill="#5c6f7c">' + fmtRaw(v) + '</text>');
    });

    /* الشارب */
    parts.push('<line x1="' + x(d.whiskerLo).toFixed(1) + '" y1="' + midY + '" x2="' +
      x(d.whiskerHi).toFixed(1) + '" y2="' + midY + '" stroke="#14507a" stroke-width="1.4"/>');
    [[d.whiskerLo], [d.whiskerHi]].forEach(function (w) {
      parts.push('<line x1="' + x(w[0]).toFixed(1) + '" y1="' + (midY - 16) + '" x2="' +
        x(w[0]).toFixed(1) + '" y2="' + (midY + 16) + '" stroke="#14507a" stroke-width="1.4"/>');
    });

    /* الصندوق */
    parts.push('<rect x="' + x(d.q1).toFixed(1) + '" y="' + boxTop + '" width="' +
      Math.max(1, x(d.q3) - x(d.q1)).toFixed(1) + '" height="' + (boxBot - boxTop) +
      '" fill="#dceaf5" stroke="#14507a" stroke-width="1.4" rx="2"/>');
    parts.push('<line x1="' + x(d.median).toFixed(1) + '" y1="' + boxTop + '" x2="' +
      x(d.median).toFixed(1) + '" y2="' + boxBot + '" stroke="#14507a" stroke-width="2.4"/>');

    /* القيم */
    d.sorted.forEach(function (v, i) {
      var flaggedZ = zFlags[i];
      var flaggedI = iqrFlags[i];
      var jitter = ((i * 7) % 9 - 4) * 2.6;
      parts.push('<circle cx="' + x(v).toFixed(1) + '" cy="' + (midY + jitter).toFixed(1) +
        '" r="' + (flaggedI || flaggedZ ? 3.8 : 2.6) + '" fill="' +
        (flaggedI ? '#b4472c' : 'rgba(20,80,122,.45)') + '" fill-opacity="0.9"' +
        (flaggedZ ? ' stroke="#14232e" stroke-width="1.4"' : '') + '/>');
    });

    /* وسوم Q1 والوسيط وQ3 */
    [['Q1', d.q1], ['الوسيط', d.median], ['Q3', d.q3]].forEach(function (pair) {
      parts.push('<text x="' + x(pair[1]).toFixed(1) + '" y="' + (boxTop - 8) +
        '" text-anchor="middle" font-size="11" fill="#5c6f7c">' + pair[0] + '</text>');
    });
    parts.push('</svg>');
    return parts.join('');
  }

  function chips(list, cls, withZ) {
    if (!list.length) return '<p class="sub">لا توجد قيم.</p>';
    return '<div class="chips">' + list.map(function (o) {
      var txt = fmtRaw(o.v) + (withZ && isFinite(o.z) ? ' (z=' + o.z.toFixed(2) + ')' : '');
      return '<span class="chip ' + (cls || '') + '" dir="ltr">' + txt + '</span>';
    }).join('') + '</div>';
  }

  function render() {
    var vals = S.parseNumberList(input.value);
    countEl.textContent = vals.length;
    if (vals.length < 2) {
      results.innerHTML = '<p class="empty">أدخل قيمتين على الأقل.</p>';
      boxEl.innerHTML = '';
      outEl.innerHTML = '<p class="empty">لا توجد قيم بعد.</p>';
      return;
    }

    var d = S.describe(vals);
    var zs = S.zScores(d.sorted, d.mean, d.sd);
    var zThr = parseFloat(zSel.value) || 3;

    var zFlagged = d.sorted.map(function (v, i) { return Math.abs(zs[i]) > zThr; });
    var iqrFlagged = d.sorted.map(function (v) { return v < d.loFence || v > d.hiFence; });

    var zList = [], iqrList = [], both = [], onlyZ = [], onlyIQR = [];
    d.sorted.forEach(function (v, i) {
      var o = { v: v, z: zs[i] };
      if (zFlagged[i]) zList.push(o);
      if (iqrFlagged[i]) iqrList.push(o);
      if (zFlagged[i] && iqrFlagged[i]) both.push(o);
      if (zFlagged[i] && !iqrFlagged[i]) onlyZ.push(o);
      if (!zFlagged[i] && iqrFlagged[i]) onlyIQR.push(o);
    });

    var modeText;
    if (d.modeCount <= 1) modeText = 'لا يوجد <small>(كل القيم مختلفة)</small>';
    else if (d.modes.length === 1) modeText = fmtRaw(d.modes[0]) + ' <small>(' + d.modeCount + ' مرات)</small>';
    else modeText = d.modes.slice(0, 4).map(fmtRaw).join('، ') +
      (d.modes.length > 4 ? '…' : '') + ' <small>(' + d.modes.length + ' قيم متكررة)</small>';

    results.innerHTML =
      '<dl class="result-grid">' +
      cell('عدد القيم <span class="en">n</span>', d.n) +
      cell('المجموع <span class="en">Sum</span>', fmt(d.sum)) +
      cell('المتوسط <span class="en">Mean</span>', fmt(d.mean)) +
      cell('الوسيط <span class="en">Median</span>', fmt(d.median)) +
      cell('المنوال <span class="en">Mode</span>', modeText) +
      cell('الانحراف المعياري <span class="en">SD</span>', fmt(d.sd)) +
      cell('التباين <span class="en">Variance</span>', fmt(d.variance)) +
      cell('معامل الاختلاف <span class="en">CV</span>', d.cv.toFixed(1) + '%') +
      cell('الربيع الأول <span class="en">Q1</span>', fmt(d.q1)) +
      cell('الربيع الثالث <span class="en">Q3</span>', fmt(d.q3)) +
      cell('المدى الربيعي <span class="en">IQR</span>', fmt(d.iqr)) +
      cell('المدى <span class="en">Range</span>', fmt(d.range)) +
      cell('أقل قيمة', fmt(d.min)) +
      cell('أعلى قيمة', fmt(d.max)) +
      cell('الالتواء <span class="en">Skewness</span>', d.skew.toFixed(2)) +
      cell('سياجا IQR', '<span dir="ltr">' + fmt(d.loFence) + ' – ' + fmt(d.hiFence) + '</span>') +
      '</dl>';

    boxEl.innerHTML = boxPlot(d, zFlagged, iqrFlagged) +
      '<p class="hint">الخط داخل الصندوق هو الوسيط، وحدود الصندوق Q1 وQ3، والشارب يمتد إلى أبعد قيمة داخل السياجين. ' +
      'النقاط البرتقالية قيم خرجت عن سياجي IQR، والمحاطة بإطار أسود قيم تجاوزت أيضاً |z| &gt; ' + zThr + '.</p>';

    var verdict;
    if (!zList.length && !iqrList.length) {
      verdict = 'القاعدتان لا تعلّمان أي قيمة في هذه البيانات: لا قيمة تبعد أكثر من ' + zThr +
        ' انحراف معياري عن المتوسط، ولا قيمة تخرج عن سياجي المدى الربيعي.';
    } else if (!onlyZ.length && !onlyIQR.length) {
      verdict = 'القاعدتان تتفقان هنا على نفس ' + (zList.length === 1 ? 'القيمة' : 'القيم') +
        ': كل قيمة علّمتها إحداهما علّمتها الأخرى.';
    } else {
      verdict = 'القاعدتان تعطيان حكماً مختلفاً: قاعدة z تعلّم ' + zList.length +
        ' قيمة، وقاعدة IQR تعلّم ' + iqrList.length + ' قيمة، والمشترك بينهما ' + both.length + '.';
      if (onlyIQR.length) {
        verdict += ' القيم التي تعلّمها IQR وحدها (' + onlyIQR.map(function (o) { return fmtRaw(o.v); }).join('، ') +
          ') قيم طرفية لكنها لم تبتعد عن المتوسط ' + zThr + ' انحرافات، وهذا يحدث كثيراً في التوزيعات الملتفة.';
      }
      if (onlyZ.length) {
        verdict += ' القيم التي تعلّمها z وحدها (' + onlyZ.map(function (o) { return fmtRaw(o.v); }).join('، ') +
          ') تبدو متطرفة نسبةً إلى المتوسط والانحراف المعياري، لكنها تقع داخل سياجي IQR، وغالباً تكون البيانات صغيرة العدد أو متباعدة بانتظام.';
      }
    }

    outEl.innerHTML =
      '<div class="rule-grid">' +
      '<div class="rule-card"><h4>قاعدة z <span class="en">Z-score</span></h4>' +
      '<p class="big">' + zList.length + '</p>' +
      '<p class="sub">قيم تحقق |z| &gt; ' + zThr + '</p>' + chips(zList, 'z', true) + '</div>' +
      '<div class="rule-card"><h4>قاعدة المدى الربيعي <span class="en">IQR rule</span></h4>' +
      '<p class="big">' + iqrList.length + '</p>' +
      '<p class="sub">قيم خارج <span dir="ltr">' + fmt(d.loFence) + ' – ' + fmt(d.hiFence) + '</span></p>' +
      chips(iqrList, '', true) + '</div>' +
      '</div>' +
      '<div class="explain">' +
      '<p>' + verdict + '</p>' +
      '<p>السبب في اختلاف الحكمين أن كل قاعدة تقيس التطرف بطريقة مختلفة. قاعدة z تقيس بُعد القيمة عن المتوسط بوحدات الانحراف المعياري، لكن القيمة الشاذة نفسها تدخل في حساب المتوسط والانحراف المعياري فترفعهما وتُخفي أثرها (تأثير الإخفاء)، ولذلك تحتاج بيانات كثيرة حتى تُعلّم شيئاً، وتصلح أساساً للتوزيع القريب من التماثل.</p>' +
      '<p>أما قاعدة IQR فتعتمد على الخمسين بالمئة الوسطى فقط (Q1 وQ3)، فلا تتأثر بالأطراف، ولهذا تعلّم في التوزيعات الملتفة أطرافاً طويلة قد تكون طبيعية لا خطأً. في هذه البيانات معامل الالتواء = ' +
      d.skew.toFixed(2) + '، ونسبة الانحراف المعياري إلى المتوسط = ' + d.cv.toFixed(1) +
      '%. القاعدة العملية: استخدم IQR للبيانات الملتفة أو القليلة، وz للبيانات القريبة من التماثل والكبيرة، واذكر القاعدة التي استخدمتها.</p>' +
      '</div>';
  }

  function cell(term, value) {
    return '<div><dt>' + term + '</dt><dd>' + value + '</dd></div>';
  }

  var timer = null;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(render, 160);
  });
  zSel.addEventListener('change', render);
  document.getElementById('calc-sample').addEventListener('click', function () {
    input.value = SAMPLE;
    render();
  });
  document.getElementById('calc-clear').addEventListener('click', function () {
    input.value = '';
    render();
  });

  input.value = SAMPLE;
  render();
})();
