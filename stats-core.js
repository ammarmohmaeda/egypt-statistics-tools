/* حسابات الإحصاء الوصفي ومنحنى لورنز — دوال صافية بلا اعتماد على الصفحة */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.StatsCore = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function toLatinDigits(s) {
    return String(s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  var NUM_RE = /-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?/g;
  var THOUSANDS_RE = /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/;
  var PLAIN_RE = /^-?\d+(?:\.\d+)?$/;
  var LABELLED_RE = /^[^\d\-+]*(?:[\s:=\t]+)(-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?)\s*$/;

  function parseLoose(s) {
    var t = String(s).trim();
    if (THOUSANDS_RE.test(t) || PLAIN_RE.test(t)) return parseFloat(t.replace(/,/g, ''));
    return null;
  }

  /* أرقام سطر واحد، مع التفريق بين فاصلة الآلاف وفاصلة الفصل */
  function lineNumbers(line) {
    var whole = parseLoose(line);
    if (whole !== null) return [whole];

    var labelled = line.match(LABELLED_RE);
    if (labelled) {
      var n0 = parseLoose(labelled[1]);
      if (n0 !== null) return [n0];
    }

    /* سطر على صورة "اسم,10,248,385": الاسم بلا أرقام ثم رقم بفواصل آلاف */
    var labelledThousands = line.match(/^(.*?)[,;\t]\s*(-?\d{1,3}(?:,\d{3})+(?:\.\d+)?)$/);
    if (labelledThousands && !/\d/.test(labelledThousands[1])) {
      return [parseFloat(labelledThousands[2].replace(/,/g, ''))];
    }

    var parts = /[;\t]/.test(line)
      ? line.split(/[;\t]+/)
      : line.split(/,+/);
    var tokens = parts.map(function (t) { return t.trim(); }).filter(Boolean);
    var out = [];
    tokens.forEach(function (tok) {
      var matches = tok.match(NUM_RE);
      if (!matches) return;
      var nums = matches.map(function (m) { return parseFloat(m.replace(/,/g, '')); })
        .filter(function (n) { return isFinite(n); });
      if (!nums.length) return;
      var hasText = /[^\d\s.,+\-()%]/.test(tok);
      if (hasText) out.push(nums[nums.length - 1]);
      else out.push.apply(out, nums);
    });
    return out;
  }

  /* يحوّل نصاً فيه أرقام أو عمود CSV إلى قائمة أرقام. */
  function parseNumberList(text) {
    var out = [];
    if (!text) return out;
    var lines = toLatinDigits(text).split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      out.push.apply(out, lineNumbers(line));
    }
    return out;
  }

  /* كما سبق، لكن يحتفظ باسم كل وحدة مع قيمتها */
  function parseLabelledList(text) {
    var rows = [];
    if (!text) return rows;
    var NUMTAIL = '(-?\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|-?\\d+(?:\\.\\d+)?)\\s*$';
    var sepRe = new RegExp('^(.*?)[,;\\t]\\s*' + NUMTAIL);
    var spaceRe = new RegExp('^(.*?)\\s+' + NUMTAIL);
    toLatinDigits(text).split(/\r?\n/).forEach(function (line) {
      var l = line.trim();
      if (!l) return;
      var label = '', value = null;
      var m = l.match(sepRe) || l.match(spaceRe);
      if (m) {
        label = m[1];
        value = parseFloat(m[2].replace(/,/g, ''));
      } else {
        var nums = lineNumbers(l);
        if (!nums.length) return;
        label = l;
        value = nums[nums.length - 1];
      }
      if (!isFinite(value)) return;
      label = (label || '').trim().replace(/[,;:\t]+$/, '').trim();
      rows.push({ label: label || ('وحدة ' + (rows.length + 1)), value: value });
    });
    return rows;
  }

  function quantile(sorted, p) {
    var n = sorted.length;
    if (!n) return NaN;
    if (n === 1) return sorted[0];
    var h = (n - 1) * p;
    var lo = Math.floor(h), hi = Math.ceil(h);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
  }

  function describe(values) {
    var n = values.length;
    if (!n) return null;
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var sum = sorted.reduce(function (a, b) { return a + b; }, 0);
    var mean = sum / n;
    var ss = sorted.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0);
    var variance = n > 1 ? ss / (n - 1) : 0;
    var sd = Math.sqrt(variance);
    var q1 = quantile(sorted, 0.25), q2 = quantile(sorted, 0.5), q3 = quantile(sorted, 0.75);
    var iqr = q3 - q1;
    var loFence = q1 - 1.5 * iqr, hiFence = q3 + 1.5 * iqr;
    var inliers = sorted.filter(function (v) { return v >= loFence && v <= hiFence; });
    var counts = {};
    sorted.forEach(function (v) { counts[v] = (counts[v] || 0) + 1; });
    var maxCount = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > maxCount) maxCount = counts[k]; });
    var modes = Object.keys(counts).filter(function (k) { return counts[k] === maxCount; })
      .map(function (k) { return parseFloat(k); });
    var skew = 0;
    if (n > 2 && sd > 0) {
      var m3 = sorted.reduce(function (a, b) { return a + Math.pow((b - mean) / sd, 3); }, 0);
      skew = (n / ((n - 1) * (n - 2))) * m3;
    }
    return {
      n: n, sorted: sorted, sum: sum, mean: mean, median: q2,
      min: sorted[0], max: sorted[n - 1], range: sorted[n - 1] - sorted[0],
      variance: variance, sd: sd,
      cv: mean !== 0 ? (sd / Math.abs(mean)) * 100 : NaN,
      q1: q1, q2: q2, q3: q3, iqr: iqr,
      loFence: loFence, hiFence: hiFence,
      whiskerLo: inliers.length ? inliers[0] : sorted[0],
      whiskerHi: inliers.length ? inliers[inliers.length - 1] : sorted[n - 1],
      modes: modes, modeCount: maxCount, skew: skew
    };
  }

  function zScores(values, mean, sd) {
    return values.map(function (v) { return sd > 0 ? (v - mean) / sd : 0; });
  }

  /* منحنى لورنز ومعامل جيني بطريقة شبه المنحرف:
     G = 1 - Σ (F_i - F_i-1)(L_i + L_i-1) */
  function lorenz(values) {
    var v = values.filter(function (x) { return isFinite(x) && x >= 0; })
      .sort(function (a, b) { return a - b; });
    var n = v.length;
    if (n < 2) return null;
    var total = v.reduce(function (a, b) { return a + b; }, 0);
    if (total <= 0) return null;
    var points = [{ F: 0, L: 0, label: null, value: null }];
    var cum = 0, area = 0, prevF = 0, prevL = 0;
    for (var i = 0; i < n; i++) {
      cum += v[i];
      var F = (i + 1) / n;
      var L = cum / total;
      area += (F - prevF) * (L + prevL);
      points.push({ F: F, L: L, value: v[i] });
      prevF = F; prevL = L;
    }
    return { n: n, total: total, points: points, gini: 1 - area, values: v };
  }

  return {
    toLatinDigits: toLatinDigits,
    parseNumberList: parseNumberList,
    parseLabelledList: parseLabelledList,
    quantile: quantile,
    describe: describe,
    zScores: zScores,
    lorenz: lorenz
  };
});
