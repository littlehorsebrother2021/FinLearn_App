/* 金融学习软件 · 4 个交互式金融实验室（纯原生 SVG / Canvas） */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmt(n, d) {
    d = d === undefined ? 2 : d;
    return Number(n).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function pct(n, d) {
    d = d === undefined ? 2 : d;
    return (Number(n) * 100).toFixed(d) + '%';
  }
  function bondPrice(face, coupon, years, y) {
    var p = 0;
    for (var t = 1; t <= years; t++) p += face * coupon / Math.pow(1 + y, t);
    p += face / Math.pow(1 + y, years);
    return p;
  }
  function metricsHtml(metrics) {
    if (!metrics || !metrics.length) return '';
    return '<div class="metric-grid">' + metrics.map(function (m) {
      return '<div class="metric ' + (m.tone || 'neutral') + '"><span class="metric-label">' + esc(m.label) + '</span><span class="metric-value">' + esc(m.value) + '</span></div>';
    }).join('') + '</div>';
  }
  function legendHtml(items) {
    return '<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--muted);padding:2px 6px 0">' +
      items.map(function (it) {
        return '<span style="display:inline-flex;align-items:center;gap:5px"><span style="width:10px;height:10px;border-radius:3px;background:' + it.color + ';display:inline-block"></span>' + esc(it.name) + '</span>';
      }).join('') + '</div>';
  }

  /* ---------- 通用折线图 ---------- */
  function lineChart(opts) {
    var W = opts.width || 760;
    var H = opts.height || 270;
    var pad = { l: 58, r: 24, t: 24, b: 40 };
    var series = opts.series || [];
    var allPts = [];
    series.forEach(function (s) { allPts = allPts.concat(s.points || []); });
    if (!allPts.length) return '';
    var xMin = opts.xMin != null ? opts.xMin : Math.min.apply(null, allPts.map(function (p) { return p.x; }));
    var xMax = opts.xMax != null ? opts.xMax : Math.max.apply(null, allPts.map(function (p) { return p.x; }));
    if (xMax === xMin) xMax = xMin + 1;
    var yMin = opts.yMin != null ? opts.yMin : Math.min.apply(null, allPts.map(function (p) { return p.y; }));
    var yMax = opts.yMax != null ? opts.yMax : Math.max.apply(null, allPts.map(function (p) { return p.y; }));
    if (yMax === yMin) { yMax += 1; yMin -= 1; }
    var yPad = (yMax - yMin) * 0.12;
    yMin -= yPad; yMax += yPad;
    if (opts.yMin != null) yMin = opts.yMin;
    if (opts.yMax != null) yMax = opts.yMax;
    function sx(x) { return pad.l + (x - xMin) / (xMax - xMin) * (W - pad.l - pad.r); }
    function sy(y) { return H - pad.b - (y - yMin) / (yMax - yMin) * (H - pad.t - pad.b); }
    function yFmt(v) { return opts.yFormat ? opts.yFormat(v) : fmt(v, 2); }
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(opts.ariaLabel || '图表') + '">');
    // horizontal grid + y labels
    var yTicks = 5;
    for (var i = 0; i <= yTicks; i++) {
      var yv = yMin + (yMax - yMin) * i / yTicks;
      var yy = sy(yv);
      parts.push('<line x1="' + pad.l + '" y1="' + yy + '" x2="' + (W - pad.r) + '" y2="' + yy + '" stroke="#94a3b8" stroke-opacity="0.18" stroke-width="1"/>');
      parts.push('<text x="' + (pad.l - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="#94a3b8">' + esc(yFmt(yv)) + '</text>');
    }
    // x ticks
    var xTicks = opts.xTicks || [];
    xTicks.forEach(function (t) {
      var xx = sx(t.x);
      parts.push('<line x1="' + xx + '" y1="' + pad.t + '" x2="' + xx + '" y2="' + (H - pad.b) + '" stroke="#94a3b8" stroke-opacity="0.09" stroke-width="1"/>');
      parts.push('<text x="' + xx + '" y="' + (H - pad.b + 18) + '" text-anchor="middle" font-size="11" fill="#94a3b8">' + esc(t.label) + '</text>');
    });
    // horizontal lines
    (opts.horizontalLines || []).forEach(function (hl) {
      if (hl.y < yMin || hl.y > yMax) return;
      var yy = sy(hl.y);
      parts.push('<line x1="' + pad.l + '" y1="' + yy + '" x2="' + (W - pad.r) + '" y2="' + yy + '" stroke="' + (hl.color || '#94a3b8') + '" stroke-width="1.3" stroke-dasharray="5 4"/>');
      if (hl.label) parts.push('<text x="' + (W - pad.r - 4) + '" y="' + (yy - 5) + '" text-anchor="end" font-size="11" fill="' + (hl.color || '#94a3b8') + '">' + esc(hl.label) + '</text>');
    });
    // vertical lines
    (opts.verticalLines || []).forEach(function (vl) {
      if (vl.x < xMin || vl.x > xMax) return;
      var xx = sx(vl.x);
      parts.push('<line x1="' + xx + '" y1="' + pad.t + '" x2="' + xx + '" y2="' + (H - pad.b) + '" stroke="' + (vl.color || '#f59e0b') + '" stroke-width="1.4" stroke-dasharray="4 4"/>');
      if (vl.label) parts.push('<text x="' + (xx + 4) + '" y="' + (pad.t + 12) + '" font-size="11" fill="' + (vl.color || '#f59e0b') + '">' + esc(vl.label) + '</text>');
    });
    // series
    series.forEach(function (s) {
      var pts = s.points || [];
      if (!pts.length) return;
      var d = pts.map(function (p, idx) { return (idx === 0 ? 'M' : 'L') + sx(p.x).toFixed(2) + ' ' + sy(p.y).toFixed(2); }).join(' ');
      if (s.fill) {
        parts.push('<path d="' + d + ' L ' + sx(pts[pts.length - 1].x).toFixed(2) + ' ' + sy(Math.max(yMin, 0)).toFixed(2) + ' L ' + sx(pts[0].x).toFixed(2) + ' ' + sy(Math.max(yMin, 0)).toFixed(2) + ' Z" fill="' + s.color + '" opacity="0.10"/>');
      }
      parts.push('<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.width || 2.4) + '" stroke-linejoin="round" stroke-linecap="round"' + (s.dashed ? ' stroke-dasharray="6 4"' : '') + '/>');
      if (s.dots) {
        pts.forEach(function (p) {
          parts.push('<circle cx="' + sx(p.x).toFixed(2) + '" cy="' + sy(p.y).toFixed(2) + '" r="3.2" fill="' + s.color + '" stroke="#fff" stroke-width="1"/>');
        });
      }
      if (s.markLast) {
        var last = pts[pts.length - 1];
        parts.push('<circle cx="' + sx(last.x).toFixed(2) + '" cy="' + sy(last.y).toFixed(2) + '" r="4.5" fill="' + s.color + '" stroke="#fff" stroke-width="1.5"/>');
      }
    });
    parts.push('</svg>');
    return parts.join('');
  }

  /* ---------- 通用柱状图（可正可负） ---------- */
  function barChart(items, opts) {
    opts = opts || {};
    var W = opts.width || 760;
    var H = opts.height || 240;
    var pad = { l: 56, r: 20, t: 28, b: 42 };
    if (!items || !items.length) return '';
    var vals = items.map(function (it) { return Number(it.value) || 0; });
    var maxV = Math.max.apply(null, vals.map(Math.abs).concat([1]));
    var yMin = Math.min(0, Math.min.apply(null, vals));
    var yMax = Math.max(0, Math.max.apply(null, vals));
    var span = (yMax - yMin) || 1;
    yMin -= span * 0.18; yMax += span * 0.18;
    function sy(y) { return H - pad.b - (y - yMin) / (yMax - yMin) * (H - pad.t - pad.b); }
    var plotW = W - pad.l - pad.r;
    var slot = plotW / items.length;
    var bw = Math.min(72, slot * 0.52);
    var zeroY = sy(0);
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(opts.ariaLabel || '柱状图') + '">');
    for (var i = 0; i <= 4; i++) {
      var yv = yMin + (yMax - yMin) * i / 4;
      var yy = sy(yv);
      parts.push('<line x1="' + pad.l + '" y1="' + yy + '" x2="' + (W - pad.r) + '" y2="' + yy + '" stroke="#94a3b8" stroke-opacity="0.16" stroke-width="1"/>');
      parts.push('<text x="' + (pad.l - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="#94a3b8">' + esc(opts.yFormat ? opts.yFormat(yv) : fmt(yv, 1)) + '</text>');
    }
    parts.push('<line x1="' + pad.l + '" y1="' + zeroY + '" x2="' + (W - pad.r) + '" y2="' + zeroY + '" stroke="#94a3b8" stroke-opacity="0.5" stroke-width="1.3"/>');
    items.forEach(function (it, idx) {
      var v = Number(it.value) || 0;
      var cx = pad.l + slot * idx + slot / 2;
      var top = Math.min(zeroY, sy(v));
      var height = Math.max(2, Math.abs(sy(v) - zeroY));
      var color = it.color || (v >= 0 ? '#14b8a6' : '#ef4444');
      parts.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + height.toFixed(1) + '" rx="5" fill="' + color + '" opacity="0.88"/>');
      var labelY = v >= 0 ? top - 7 : top + height + 15;
      parts.push('<text x="' + cx.toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + color + '">' + esc(it.display != null ? it.display : fmt(v, 2)) + '</text>');
      parts.push('<text x="' + cx.toFixed(1) + '" y="' + (H - pad.b + 20) + '" text-anchor="middle" font-size="12" fill="#8b9a94">' + esc(it.label) + '</text>');
    });
    parts.push('</svg>');
    return parts.join('');
  }

  /* ================= 实验室 1：债券久期与利率冲击 ================= */
  function initLab1() {
    var root = document.getElementById('lab1');
    if (!root) return;
    var couponEl = document.getElementById('lab1Coupon');
    var maturityEl = document.getElementById('lab1Maturity');
    var shockEl = document.getElementById('lab1Shock');
    var barsEl = document.getElementById('lab1Bars');
    var tlEl = document.getElementById('lab1Timeline');
    var resultEl = document.getElementById('lab1Result');
    var legendEl = document.getElementById('lab1Legend');

    function update() {
      var couponPct = Number(couponEl.value);
      var coupon = couponPct / 100;
      var n = Math.round(Number(maturityEl.value));
      var shockPct = Number(shockEl.value);
      var baseY = coupon;
      var rawY = baseY + shockPct / 100;
      var y = Math.max(0.0001, rawY);
      var clamped = rawY < 0.0001;

      document.getElementById('lab1CouponVal').textContent = couponPct.toFixed(2) + '%';
      document.getElementById('lab1MaturityVal').textContent = n + ' 年';
      document.getElementById('lab1ShockVal').textContent = (shockPct >= 0 ? '+' : '') + shockPct.toFixed(1) + '%';

      var priceMain = bondPrice(100, coupon, n, y);
      var chgMain = priceMain / 100 - 1;
      var priceShort = bondPrice(100, coupon, 2, y);
      var chgShort = priceShort / 100 - 1;
      var priceLong = bondPrice(100, coupon, 10, y);
      var chgLong = priceLong / 100 - 1;

      // 修正久期近似：以价格对利率的数值导数估算
      var dy = 0.0001;
      var pUp = bondPrice(100, coupon, n, y + dy);
      var pDn = bondPrice(100, coupon, n, Math.max(0.00001, y - dy));
      var modDur = -(pUp - pDn) / (2 * dy) / priceMain;

      barsEl.innerHTML = barChart([
        { label: '短久期(2年)', value: chgShort * 100, display: pct(chgShort) },
        { label: '当前债券(' + n + '年)', value: chgMain * 100, display: pct(chgMain) },
        { label: '长久期(10年)', value: chgLong * 100, display: pct(chgLong) }
      ], { yFormat: function (v) { return v.toFixed(1) + '%'; }, ariaLabel: '利率冲击下价格变化柱状图' });

      var events = [
        { t: 'T=0', label: '买入', flows: [{ dir: 'down', amount: priceMain, text: '市值 ' + fmt(priceMain) + ' 元' }] }
      ];
      for (var t = 1; t <= n; t++) {
        var flow;
        if (t === n) flow = { dir: 'up', amount: coupon * 100 + 100, text: '本息 ' + fmt(coupon * 100 + 100) + ' 元' };
        else flow = { dir: 'up', amount: coupon * 100, text: '利息 ' + fmt(coupon * 100) + ' 元' };
        events.push({ t: 'T=' + t, label: '第 ' + t + ' 年', flows: [flow] });
      }
      tlEl.innerHTML = window.FinSvg && window.FinSvg.timeline
        ? window.FinSvg.timeline({ events: events })
        : '';

      resultEl.innerHTML = '<div class="slider-summary">市场到期收益率变为 ' + (y * 100).toFixed(2) + '%（' +
        (clamped ? '利率下限已按 0.01% 处理' : '较原利率 ' + (shockPct >= 0 ? '上升 ' : '下降 ') + Math.abs(shockPct).toFixed(1) + '%') +
        '）→ 当前债券价格 ' + fmt(priceMain) + ' 元，涨跌 ' + pct(chgMain) + '；估算修正久期约 ' + modDur.toFixed(2) + '。</div>' +
        metricsHtml([
          { label: '当前债券价格（面值100）', value: fmt(priceMain) + ' 元', tone: chgMain >= 0 ? 'good' : 'bad' },
          { label: '当前债券涨跌', value: pct(chgMain), tone: chgMain >= 0 ? 'good' : 'bad' },
          { label: '修正久期（估算）', value: modDur.toFixed(2), tone: 'neutral' },
          { label: '10年期对比', value: pct(chgLong), tone: chgLong >= 0 ? 'good' : 'bad' }
        ]);
      legendEl.innerHTML = legendHtml([{ name: '上涨', color: '#14b8a6' }, { name: '下跌', color: '#ef4444' }]);
    }
    [couponEl, maturityEl, shockEl].forEach(function (el) { el.addEventListener('input', update); });
    update();
  }

  /* ================= 实验室 2：基金费率与 A/C 临界 ================= */
  function initLab2() {
    var root = document.getElementById('lab2');
    if (!root) return;
    var aEl = document.getElementById('lab2AFee');
    var cEl = document.getElementById('lab2CFee');
    var opEl = document.getElementById('lab2OpFee');
    var retEl = document.getElementById('lab2Return');
    var daysEl = document.getElementById('lab2Days');
    var chartEl = document.getElementById('lab2Chart');
    var resultEl = document.getElementById('lab2Result');
    var legendEl = document.getElementById('lab2Legend');

    function update() {
      var aFee = Number(aEl.value) / 100;
      var cFee = Number(cEl.value) / 100;
      var opFee = Number(opEl.value) / 100;
      var expRet = Number(retEl.value) / 100;
      var days = Math.round(Number(daysEl.value));
      document.getElementById('lab2AFeeVal').textContent = Number(aEl.value).toFixed(2) + '%';
      document.getElementById('lab2CFeeVal').textContent = Number(cEl.value).toFixed(2) + '%';
      document.getElementById('lab2OpFeeVal').textContent = Number(opEl.value).toFixed(2) + '%';
      document.getElementById('lab2ReturnVal').textContent = Number(retEl.value).toFixed(1) + '%';
      document.getElementById('lab2DaysVal').textContent = days + ' 天';

      var rA = expRet - opFee;
      var rC = rA - cFee;
      var ptsA = [], ptsC = [];
      for (var d = 0; d <= 1825; d += 5) {
        var t = d / 365;
        ptsA.push({ x: d, y: (1 - aFee) * Math.pow(1 + rA, t) });
        ptsC.push({ x: d, y: Math.pow(1 + rC, t) });
      }
      var valA = (1 - aFee) * Math.pow(1 + rA, days / 365);
      var valC = Math.pow(1 + rC, days / 365);
      var penalty = days < 7;
      if (penalty) { valA *= (1 - 0.015); valC *= (1 - 0.015); }

      var breakeven = null;
      if (aFee > 0 && cFee > 0) {
        var denom = Math.log((1 + rC) / (1 + rA));
        if (denom < 0) breakeven = Math.log(1 - aFee) / denom * 365;
      }
      var beLabel;
      if (breakeven != null) {
        beLabel = breakeven > 1825 ? '约 ' + Math.round(breakeven) + ' 天（>5年）' : '约 ' + Math.round(breakeven) + ' 天';
      } else if (aFee <= 0 && cFee <= 0) {
        beLabel = '两费率均为 0，曲线重合';
      } else if (aFee <= 0) {
        beLabel = 'A 类始终更省（无申购费）';
      } else {
        beLabel = 'C 类始终更省（无销售服务费）';
      }
      var verticals = [];
      if (breakeven != null && breakeven >= 0 && breakeven <= 1825) {
        verticals.push({ x: breakeven, color: '#f59e0b', label: '临界 ' + Math.round(breakeven) + ' 天' });
      }
      verticals.push({ x: days, color: '#3b82f6', label: '当前 ' + days + ' 天' });

      chartEl.innerHTML = lineChart({
        width: 780, height: 280,
        series: [
          { name: 'A 类', color: '#2563eb', points: ptsA, width: 2.4 },
          { name: 'C 类', color: '#14b8a6', points: ptsC, width: 2.4 }
        ],
        xMin: 0, xMax: 1825,
        xTicks: [0, 365, 730, 1095, 1460, 1825].map(function (d) {
          return { x: d, label: d === 0 ? '0' : (d % 365 === 0 ? (d / 365) + '年' : d + '天') };
        }),
        yFormat: function (v) { return (v * 100).toFixed(0) + '%'; },
        verticalLines: verticals,
        ariaLabel: 'A类和C类净收益曲线'
      });
      legendEl.innerHTML = legendHtml([{ name: 'A 类（前端申购费）', color: '#2563eb' }, { name: 'C 类（年度销售服务费）', color: '#14b8a6' }, { name: '当前持有期', color: '#3b82f6' }]);

      resultEl.innerHTML = '<div class="slider-summary">投入 10,000 元、持有 ' + days + ' 天：A 类约 ' + fmt(valA * 10000) + ' 元，C 类约 ' + fmt(valC * 10000) + ' 元；' +
        '盈亏平衡临界：' + beLabel + '。' + (penalty ? ' ⚠️ 持有不满 7 天，已计入 1.5% 惩罚性赎回费。' : '') + '</div>' +
        metricsHtml([
          { label: 'A 类期末资产', value: fmt(valA * 10000) + ' 元', tone: valA >= valC ? 'good' : 'neutral' },
          { label: 'C 类期末资产', value: fmt(valC * 10000) + ' 元', tone: valC >= valA ? 'good' : 'neutral' },
          { label: '盈亏平衡临界', value: beLabel, tone: 'warn' },
          { label: '7天惩罚检查', value: penalty ? '触发 1.5%' : '未触发', tone: penalty ? 'bad' : 'good' }
        ]);
    }
    [aEl, cEl, opEl, retEl, daysEl].forEach(function (el) { el.addEventListener('input', update); });
    update();
  }

  /* ================= 实验室 3：定投微笑曲线 ================= */
  function initLab3() {
    var root = document.getElementById('lab3');
    if (!root) return;
    var scenarioEl = document.getElementById('lab3Scenario');
    var amountEl = document.getElementById('lab3Amount');
    var chartEl = document.getElementById('lab3Chart');
    var barsEl = document.getElementById('lab3Bars');
    var resultEl = document.getElementById('lab3Result');
    var legendEl = document.getElementById('lab3Legend');

    function buildNav(scenario) {
      var nav = [];
      for (var i = 0; i < 12; i++) {
        var v;
        if (scenario === 'smile') {
          if (i <= 4) v = 1 - 0.30 * (i / 4);
          else v = 0.70 + 0.40 * ((i - 4) / 7);
        } else if (scenario === 'up') {
          v = 1 + 0.35 * (i / 11);
        } else if (scenario === 'bear') {
          v = 1 - 0.25 * (i / 11) + 0.06 * Math.sin(i * 1.5);
        } else {
          v = 1 + 0.08 * Math.sin(i * 1.2) - 0.12 * (i / 11);
        }
        nav.push(Math.max(0.1, v));
      }
      return nav;
    }

    function update() {
      var scenario = scenarioEl.value;
      var amount = Number(amountEl.value);
      document.getElementById('lab3AmountVal').textContent = '¥' + fmt(amount, 0);
      var nav = buildNav(scenario);
      var total = amount * 12;
      var shares = 0;
      for (var i = 0; i < 12; i++) shares += amount / nav[i];
      var avgCost = total / shares;
      var finalNav = nav[11];
      var dcaValue = shares * finalNav;
      var dcaReturn = dcaValue / total - 1;
      var lumpShares = total / nav[0];
      var lumpValue = lumpShares * finalNav;
      var lumpReturn = lumpValue / total - 1;

      var minIdx = 0;
      for (var j = 1; j < nav.length; j++) if (nav[j] < nav[minIdx]) minIdx = j;
      var dcaBE = -1, lumpBE = -1;
      for (var k = minIdx + 1; k < nav.length; k++) {
        if (dcaBE === -1 && nav[k] >= avgCost) dcaBE = k + 1;
        if (lumpBE === -1 && nav[k] >= nav[0]) lumpBE = k + 1;
      }
      var beText = dcaBE === -1 ? '期末尚未回到均价' : '第 ' + dcaBE + ' 个月';
      var lumpBeText = lumpBE === -1 ? '期末尚未回本' : '第 ' + lumpBE + ' 个月';

      var pricePoints = nav.map(function (v, idx) { return { x: idx + 1, y: v }; });
      var xTicks = [];
      for (var m = 1; m <= 12; m++) xTicks.push({ x: m, label: m + '月' });
      chartEl.innerHTML = lineChart({
        width: 780, height: 280,
        series: [{ name: '基金净值', color: '#2563eb', points: pricePoints, dots: true, markLast: true, fill: true }],
        xMin: 1, xMax: 12, xTicks: xTicks,
        yFormat: function (v) { return v.toFixed(2); },
        horizontalLines: [
          { y: avgCost, color: '#14b8a6', label: '定投均价 ' + avgCost.toFixed(3) },
          { y: nav[0], color: '#94a3b8', label: '一次性成本 ' + nav[0].toFixed(2) }
        ],
        ariaLabel: '定投净值曲线'
      });
      barsEl.innerHTML = barChart([
        { label: '定投收益率', value: dcaReturn * 100, display: pct(dcaReturn), color: dcaReturn >= 0 ? '#14b8a6' : '#ef4444' },
        { label: '一次性收益率', value: lumpReturn * 100, display: pct(lumpReturn), color: lumpReturn >= 0 ? '#14b8a6' : '#ef4444' }
      ], { width: 380, height: 230, yFormat: function (v) { return v.toFixed(0) + '%'; }, ariaLabel: '定投与一次性收益对比' });
      legendEl.innerHTML = legendHtml([{ name: '基金净值', color: '#2563eb' }, { name: '定投平均成本', color: '#14b8a6' }, { name: '一次性成本线', color: '#94a3b8' }]);

      var scenarioName = { smile: '先跌后涨（微笑曲线）', up: '单边上涨', bear: '震荡下跌' }[scenario] || '';
      resultEl.innerHTML = '<div class="slider-summary">行情：' + esc(scenarioName) + '；每月定投 ¥' + fmt(amount, 0) + '，共 12 期（一次性投入 ¥' + fmt(total, 0) + '）。' +
        '定投平均成本 ' + avgCost.toFixed(3) + ' 元，期末净值 ' + finalNav.toFixed(2) + ' 元；定投回本节点：' + beText + '；一次性回本节点：' + lumpBeText + '。</div>' +
        metricsHtml([
          { label: '定投平均持仓成本', value: avgCost.toFixed(3) + ' 元', tone: 'neutral' },
          { label: '定投期末收益率', value: pct(dcaReturn), tone: dcaReturn >= 0 ? 'good' : 'bad' },
          { label: '一次性期末收益率', value: pct(lumpReturn), tone: lumpReturn >= 0 ? 'good' : 'bad' },
          { label: '定投期末市值', value: '¥' + fmt(dcaValue, 0), tone: dcaValue >= total ? 'good' : 'bad' }
        ]);
    }
    scenarioEl.addEventListener('change', update);
    amountEl.addEventListener('input', update);
    update();
  }

  /* ================= 实验室 4：股债配置与年度再平衡 ================= */
  function initLab4() {
    var root = document.getElementById('lab4');
    if (!root) return;
    var allocEl = document.getElementById('lab4Alloc');
    var scenarioEl = document.getElementById('lab4Scenario');
    var chartEl = document.getElementById('lab4Chart');
    var resultEl = document.getElementById('lab4Result');
    var legendEl = document.getElementById('lab4Legend');

    var SCENARIOS = {
      mixed: { name: '5年综合（牛-熊-震荡）', stock: [0.25, -0.20, 0.08, 0.30, -0.05], bond: [0.03, 0.04, 0.02, 0.02, 0.03] },
      bull: { name: '偏牛市周期', stock: [0.22, 0.28, 0.18, 0.25, 0.15], bond: [0.02, 0.02, 0.02, 0.02, 0.02] },
      bear: { name: '偏熊市周期', stock: [-0.25, -0.12, -0.18, 0.06, -0.08], bond: [0.04, 0.04, 0.03, 0.03, 0.03] }
    };

    function maxDrawdown(series) {
      var peak = series[0], mdd = 0;
      for (var i = 1; i < series.length; i++) {
        if (series[i] > peak) peak = series[i];
        var dd = (peak - series[i]) / peak;
        if (dd > mdd) mdd = dd;
      }
      return mdd;
    }

    function update() {
      var alloc = Number(allocEl.value) / 100;
      var sc = SCENARIOS[scenarioEl.value] || SCENARIOS.mixed;
      document.getElementById('lab4AllocVal').textContent = Math.round(alloc * 100) + '% 股票 / ' + Math.round((1 - alloc) * 100) + '% 债券';
      $allPreset('#lab4Presets').forEach(function (b) { b.classList.toggle('active', Number(b.getAttribute('data-alloc')) === Math.round(alloc * 100)); });
      var start = 10000;

      // 再平衡组合
      var rebal = [start];
      var total = start;
      for (var i = 0; i < 5; i++) {
        var stockPart = total * alloc * (1 + sc.stock[i]);
        var bondPart = total * (1 - alloc) * (1 + sc.bond[i]);
        total = stockPart + bondPart;
        rebal.push(total);
      }
      // 躺平不动
      var hold = [start];
      var stockVal = start * alloc;
      var bondVal = start * (1 - alloc);
      for (var j = 0; j < 5; j++) {
        stockVal *= (1 + sc.stock[j]);
        bondVal *= (1 + sc.bond[j]);
        hold.push(stockVal + bondVal);
      }

      var rebalFinal = rebal[5], holdFinal = hold[5];
      var rebalRet = rebalFinal / start - 1, holdRet = holdFinal / start - 1;
      var rebalMdd = maxDrawdown(rebal), holdMdd = maxDrawdown(hold);
      var diff = rebalFinal - holdFinal;

      var xTicks = [{ x: 0, label: '起点' }];
      for (var y = 1; y <= 5; y++) xTicks.push({ x: y, label: '第' + y + '年' });
      chartEl.innerHTML = lineChart({
        width: 780, height: 280,
        series: [
          { name: '年度再平衡', color: '#14b8a6', points: rebal.map(function (v, idx) { return { x: idx, y: v }; }), dots: true, width: 2.6 },
          { name: '躺平不动', color: '#f59e0b', points: hold.map(function (v, idx) { return { x: idx, y: v }; }), dots: true, width: 2.4, dashed: true }
        ],
        xMin: 0, xMax: 5, xTicks: xTicks,
        yFormat: function (v) { return fmt(v, 0); },
        ariaLabel: '股债组合再平衡与躺平对比曲线'
      });
      legendEl.innerHTML = legendHtml([{ name: '每年再平衡', color: '#14b8a6' }, { name: '躺平不动', color: '#f59e0b' }]);

      resultEl.innerHTML = '<div class="slider-summary">' + esc(sc.name) + '，初始 10,000 元，股债比例 ' + Math.round(alloc * 100) + '/' + Math.round((1 - alloc) * 100) +
        '：再平衡期末 ¥' + fmt(rebalFinal, 0) + '（' + pct(rebalRet) + '），躺平期末 ¥' + fmt(holdFinal, 0) + '（' + pct(holdRet) + '）；再平衡相对改善 ' + (diff >= 0 ? '+' : '') + '¥' + fmt(diff, 0) + '。</div>' +
        metricsHtml([
          { label: '再平衡期末资产', value: '¥' + fmt(rebalFinal, 0), tone: rebalFinal >= holdFinal ? 'good' : 'neutral' },
          { label: '躺平期末资产', value: '¥' + fmt(holdFinal, 0), tone: holdFinal >= rebalFinal ? 'good' : 'neutral' },
          { label: '再平衡最大回撤', value: pct(rebalMdd), tone: 'warn' },
          { label: '躺平最大回撤', value: pct(holdMdd), tone: 'warn' }
        ]);
    }

    $allPreset('#lab4Presets').forEach(function (btn) {
      btn.addEventListener('click', function () {
        allocEl.value = btn.getAttribute('data-alloc');
        update();
      });
    });
    allocEl.addEventListener('input', update);
    scenarioEl.addEventListener('change', update);
    update();
  }
  function $allPreset(sel) {
    return Array.prototype.slice.call(document.querySelectorAll(sel + ' [data-alloc]'));
  }

  /* ================= 总渲染 ================= */
  function render(container) {
    container.innerHTML = '<div class="page-head"><h1>🧪 交互式金融实验室</h1>' +
      '<p>4 个可视化实验：拖动滑块实时联动与压力测试，全部使用纯原生 SVG 绘制，完全离线可用。</p></div>' +
      '<div class="lab-grid">' +

      '<section class="lab-card" id="lab1">' +
      '<div class="lab-head"><h2>① 债券久期与利率冲击模拟器</h2><p>调节票面利率、剩余期限和市场利率变动（−2% ~ +2%），观察债券价格变化、现金流时间轴，以及短久期与长久期债券的跌涨幅差异。</p></div>' +
      '<div class="lab-controls">' +
      '<div class="ctrl"><div class="ctrl-top"><span>票面利率</span><strong id="lab1CouponVal">3.00%</strong></div><input type="range" id="lab1Coupon" min="0.5" max="8" step="0.25" value="3"></div>' +
      '<div class="ctrl"><div class="ctrl-top"><span>剩余期限</span><strong id="lab1MaturityVal">3 年</strong></div><input type="range" id="lab1Maturity" min="1" max="20" step="1" value="3"></div>' +
      '<div class="ctrl"><div class="ctrl-top"><span>市场利率变动</span><strong id="lab1ShockVal">+1.0%</strong></div><input type="range" id="lab1Shock" min="-2" max="2" step="0.1" value="1"></div>' +
      '</div>' +
      '<div class="svg-chart" id="lab1Bars"></div>' +
      '<div id="lab1Legend"></div>' +
      '<div class="lab-result" id="lab1Result"></div>' +
      '<p class="tl-title" style="margin-top:14px">当前债券现金流时间轴（向下=买入，向上=收本息）</p>' +
      '<div class="timeline-scroll" id="lab1Timeline"></div>' +
      '</section>' +

      '<section class="lab-card" id="lab2">' +
      '<div class="lab-head"><h2>② 基金费率复利拖累与 A/C 类临界计算器</h2><p>调节 A 类申购费、C 类销售服务费、管理托管费、预期收益率和持有天数，画出两条净收益曲线并高亮盈亏平衡临界天数。</p></div>' +
      '<div class="lab-controls">' +
      '<div class="ctrl"><div class="ctrl-top"><span>A 类申购费（一次性）</span><strong id="lab2AFeeVal">1.20%</strong></div><input type="range" id="lab2AFee" min="0" max="2" step="0.05" value="1.2"></div>' +
      '<div class="ctrl"><div class="ctrl-top"><span>C 类销售服务费（年）</span><strong id="lab2CFeeVal">0.40%</strong></div><input type="range" id="lab2CFee" min="0" max="1.5" step="0.05" value="0.4"></div>' +
      '<div class="ctrl"><div class="ctrl-top"><span>管理费+托管费（年）</span><strong id="lab2OpFeeVal">0.80%</strong></div><input type="range" id="lab2OpFee" min="0" max="2" step="0.05" value="0.8"></div>' +
      '<div class="ctrl"><div class="ctrl-top"><span>预期年化收益率</span><strong id="lab2ReturnVal">4.0%</strong></div><input type="range" id="lab2Return" min="0" max="10" step="0.5" value="4"></div>' +
      '<div class="ctrl"><div class="ctrl-top"><span>预计持有天数</span><strong id="lab2DaysVal">365 天</strong></div><input type="range" id="lab2Days" min="1" max="1825" step="1" value="365"></div>' +
      '</div>' +
      '<div class="svg-chart" id="lab2Chart"></div>' +
      '<div id="lab2Legend"></div>' +
      '<div class="lab-result" id="lab2Result"></div>' +
      '</section>' +

      '<section class="lab-card" id="lab3">' +
      '<div class="lab-head"><h2>③ 定投微笑曲线与成本摊薄模拟器</h2><p>切换三种行情，实时对比“一次性梭哈”与“每月定投”的平均持仓成本、回本节点和最终收益率。</p></div>' +
      '<div class="lab-controls">' +
      '<div class="ctrl"><div class="ctrl-top"><span>行情情景</span></div><select id="lab3Scenario"><option value="smile">先跌后涨（微笑曲线）</option><option value="up">单边上涨</option><option value="bear">震荡下跌</option></select></div>' +
      '<div class="ctrl"><div class="ctrl-top"><span>每月定投金额</span><strong id="lab3AmountVal">¥1,000</strong></div><input type="range" id="lab3Amount" min="500" max="5000" step="100" value="1000"></div>' +
      '</div>' +
      '<div class="svg-chart" id="lab3Chart"></div>' +
      '<div id="lab3Legend"></div>' +
      '<div class="lab-split mt12"><div class="svg-chart" id="lab3Bars"></div><div class="lab-result" id="lab3Result"></div></div>' +
      '</section>' +

      '<section class="lab-card" id="lab4">' +
      '<div class="lab-head"><h2>④ 股债配置与年度再平衡模拟器（简版耶鲁模型）</h2><p>自定义股债比例，在 5 年周期（含牛市、熊市、震荡市）中对比“开启年度再平衡”与“躺平不动”的收益及最大回撤。</p></div>' +
      '<div class="preset-row" id="lab4Presets"><button class="btn small secondary" data-alloc="20">20/80 保守</button><button class="btn small secondary" data-alloc="50">50/50 平衡</button><button class="btn small secondary" data-alloc="80">80/20 进取</button></div>' +
      '<div class="lab-controls">' +
      '<div class="ctrl"><div class="ctrl-top"><span>股票仓位</span><strong id="lab4AllocVal">60% 股票 / 40% 债券</strong></div><input type="range" id="lab4Alloc" min="0" max="100" step="5" value="60"></div>' +
      '<div class="ctrl"><div class="ctrl-top"><span>5 年行情情景</span></div><select id="lab4Scenario"><option value="mixed">5年综合（牛-熊-震荡）</option><option value="bull">偏牛市周期</option><option value="bear">偏熊市周期</option></select></div>' +
      '</div>' +
      '<div class="svg-chart" id="lab4Chart"></div>' +
      '<div id="lab4Legend"></div>' +
      '<div class="lab-result" id="lab4Result"></div>' +
      '</section>' +

      '</div>';

    initLab1();
    initLab2();
    initLab3();
    initLab4();
  }

  window.SIMULATORS = { render: render };
})();
