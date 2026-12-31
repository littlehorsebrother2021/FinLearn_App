/* 金融学习软件 · 主逻辑（原生 JS，离线可用） */
(function () {
  'use strict';

  var DATA = window.APP_DATA || {};
  var courses = DATA.courses || [];
  var glossary = DATA.glossary || [];
  var STORAGE_KEY = 'finlearn_state_v1';
  var courseById = {};
  var questionMap = {};
  var moduleOrder = [];

  courses.forEach(function (c) {
    courseById[c.id] = c;
    if (moduleOrder.indexOf(c.moduleId) === -1) moduleOrder.push(c.moduleId);
    (c.quiz || []).forEach(function (q, idx) {
      questionMap[q.id] = { course: c, q: q, idx: idx };
    });
  });

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function defaultState() {
    return { quiz: {}, wrongBook: {}, notes: {}, theme: 'light', lastLesson: courses.length ? courses[0].id : '1-1' };
  }
  function loadState() {
    var base = defaultState();
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.quiz && typeof parsed.quiz === 'object') base.quiz = parsed.quiz;
        if (parsed.wrongBook && typeof parsed.wrongBook === 'object') base.wrongBook = parsed.wrongBook;
        if (parsed.notes && typeof parsed.notes === 'object') base.notes = parsed.notes;
        if (parsed.theme === 'dark' || parsed.theme === 'light') base.theme = parsed.theme;
        if (parsed.lastLesson && courseById[parsed.lastLesson]) base.lastLesson = parsed.lastLesson;
      }
    } catch (e) { /* 本地存储不可用时仍可离线使用 */ }
    return base;
  }
  function saveState() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  var state = loadState();
  var wrongFeedback = {};

  function toast(msg, type) {
    var wrap = $('#toastWrap');
    if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity .25s';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 2600);
  }

  function isLessonComplete(course) {
    if (!course || !course.quiz || !course.quiz.length) return false;
    return course.quiz.every(function (q) {
      return state.quiz[q.id] && state.quiz[q.id].correct === true;
    });
  }

  /* ---------------- 主题 ---------------- */
  function applyTheme() {
    var theme = state.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    var btn = $('#themeBtn');
    if (btn) btn.textContent = theme === 'dark' ? '☀️ 浅色' : '🌙 深色';
  }

  /* ---------------- SVG 现金流时间轴 ---------------- */
  function renderTimeline(tl) {
    if (!tl || !tl.events || !tl.events.length) return '';
    var events = tl.events;
    var n = events.length;
    var padX = 78, gap = 150;
    var W = Math.max(700, padX * 2 + Math.max(0, n - 1) * gap);
    var H = 330, axisY = 154;
    var parts = [];
    parts.push('<svg class="timeline-svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="现金流时间轴">');
    parts.push('<defs>');
    parts.push('<marker id="tlArrowDown" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" class="tl-arrow-down"/></marker>');
    parts.push('<marker id="tlArrowUp" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" class="tl-arrow-up"/></marker>');
    parts.push('<marker id="tlArrowAxis" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" class="tl-arrow-axis"/></marker>');
    parts.push('</defs>');
    parts.push('<line x1="34" y1="' + axisY + '" x2="' + (W - 28) + '" y2="' + axisY + '" class="tl-axis" marker-end="url(#tlArrowAxis)"/>');
    events.forEach(function (ev, i) {
      var x = n === 1 ? W / 2 : padX + i * (W - padX * 2) / (n - 1);
      var flows = ev.flows || [];
      var count = flows.length;
      flows.forEach(function (f, j) {
        var off = count > 1 ? (j - (count - 1) / 2) * 58 : 0;
        var fx = x + off;
        var text = f.text || (f.amount != null ? String(f.amount) : '');
        if (f.dir === 'down') {
          parts.push('<line x1="' + fx + '" y1="' + (axisY + 4) + '" x2="' + fx + '" y2="' + (axisY + 68) + '" class="tl-line-down" marker-end="url(#tlArrowDown)"/>');
          parts.push('<text x="' + fx + '" y="' + (axisY + 87) + '" text-anchor="middle" class="tl-text-down">' + escapeHtml(text) + '</text>');
        } else {
          parts.push('<line x1="' + fx + '" y1="' + (axisY - 4) + '" x2="' + fx + '" y2="' + (axisY - 68) + '" class="tl-line-up" marker-end="url(#tlArrowUp)"/>');
          parts.push('<text x="' + fx + '" y="' + (axisY - 79) + '" text-anchor="middle" class="tl-text-up">' + escapeHtml(text) + '</text>');
        }
      });
      parts.push('<circle cx="' + x + '" cy="' + axisY + '" r="5" class="tl-tick"/>');
      parts.push('<text x="' + x + '" y="' + (axisY + 112) + '" text-anchor="middle" class="tl-t">' + escapeHtml(ev.t || '') + '</text>');
      parts.push('<text x="' + x + '" y="' + (axisY + 130) + '" text-anchor="middle" class="tl-name">' + escapeHtml(ev.label || '') + '</text>');
    });
    parts.push('</svg>');
    return parts.join('');
  }
  window.FinSvg = { timeline: renderTimeline };

  /* ---------------- 侧边栏 ---------------- */
  function renderSidebar(activeLessonId) {
    var tree = $('#chapterTree');
    if (!tree) return;
    var html = '';
    moduleOrder.forEach(function (mid) {
      var list = courses.filter(function (c) { return c.moduleId === mid; });
      if (!list.length) return;
      html += '<div class="module-group"><div class="module-title">' + escapeHtml(list[0].moduleTitle) + '</div>';
      list.forEach(function (c) {
        var done = isLessonComplete(c);
        var active = activeLessonId === c.id ? ' active' : '';
        html += '<button class="lesson-link' + (done ? ' done' : '') + active + '" data-lesson="' + c.id + '">' +
          '<span class="check-dot">✓</span><span>' + escapeHtml(c.title) + '</span></button>';
      });
      html += '</div>';
    });
    tree.innerHTML = html;
    var doneCount = courses.filter(isLessonComplete).length;
    var total = courses.length;
    $('#progressText').textContent = doneCount + ' / ' + total;
    $('#progressFill').style.width = (total ? (doneCount / total * 100) : 0) + '%';
  }

  /* ---------------- 课程页 ---------------- */
  function buildSliderHtml(slider) {
    return '<div class="slider-box">' +
      '<div class="slider-top"><span class="slider-label">' + escapeHtml(slider.label) + '</span>' +
      '<span class="slider-value" id="sliderValue">' + slider.value + escapeHtml(slider.unit || '') + '</span></div>' +
      '<input type="range" id="lessonSlider" min="' + slider.min + '" max="' + slider.max + '" step="' + slider.step + '" value="' + slider.value + '">' +
      '<p class="slider-hint">' + escapeHtml(slider.hint || '') + '</p>' +
      '<div id="sliderResult"></div></div>';
  }

  function renderSliderResult(slider, v, box) {
    if (!box) return;
    var r;
    try { r = slider.compute(Number(v)); } catch (e) { box.innerHTML = '<p class="muted">计算出错</p>'; return; }
    var maxBar = 1;
    (r.bars || []).forEach(function (b) { maxBar = Math.max(maxBar, Math.abs(Number(b.value) || 0)); });
    var html = '<div class="slider-summary">' + escapeHtml(r.summary || '') + '</div>';
    if (r.metrics && r.metrics.length) {
      html += '<div class="metric-grid">';
      r.metrics.forEach(function (m) {
        html += '<div class="metric ' + (m.tone || 'neutral') + '"><span class="metric-label">' + escapeHtml(m.label) + '</span><span class="metric-value">' + escapeHtml(m.value) + '</span></div>';
      });
      html += '</div>';
    }
    if (r.bars && r.bars.length) {
      html += '<div class="bars">';
      r.bars.forEach(function (b) {
        var w = Math.min(100, Math.abs(Number(b.value) || 0) / maxBar * 100);
        var tone = /^-/.test(String(b.display || '')) ? ' bad' : '';
        html += '<div class="bar-row' + tone + '"><span>' + escapeHtml(b.label) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + w + '%"></div></div><span class="bar-num">' + escapeHtml(b.display) + '</span></div>';
      });
      html += '</div>';
    }
    box.innerHTML = html;
  }

  function buildQuizItem(q, idx) {
    var answered = state.quiz[q.id];
    var answer = q.answer;
    var opts = '';
    q.options.forEach(function (text, i) {
      var cls = 'quiz-opt';
      if (answered) {
        cls += ' locked';
        if (i === answer) cls += ' correct';
        if (answered.selected === i && !answered.correct) cls += ' wrong';
      }
      opts += '<button class="' + cls + '" data-quiz-opt="' + q.id + '" data-idx="' + i + '">' +
        '<span class="opt-key">' + String.fromCharCode(65 + i) + '</span><span>' + escapeHtml(text) + '</span></button>';
    });
    var explain = '';
    if (answered) {
      explain = '<div class="quiz-explain">' +
        (answered.correct ? '✅ 回答正确。' : '❌ 回答错误，已记入错题本。') +
        ' ' + escapeHtml(q.explanation) + '</div>';
    } else {
      explain = '<div class="quiz-explain hidden"></div>';
    }
    var footer = answered
      ? '<div class="quiz-footer"><button class="btn ghost small quiz-retry" data-quiz-retry="' + q.id + '">重做此题</button></div>'
      : '<div class="quiz-footer"><span class="muted small">点击选项即判定，答错自动进入错题本</span></div>';
    return '<div class="quiz-item" data-qid="' + q.id + '">' +
      '<p class="quiz-q"><span class="qidx">Q' + (idx + 1) + '</span>' + escapeHtml(q.question) + '</p>' +
      '<div class="quiz-options">' + opts + '</div>' + explain + footer + '</div>';
  }

  function renderConceptDiff(cd) {
    if (!cd) return '';
    var html = '<div class="compare-box">';
    html += '<div class="compare-head"><h3>' + escapeHtml(cd.title || '') + '</h3>' +
      (cd.badge ? '<span class="compare-badge">' + escapeHtml(cd.badge) + '</span>' : '') + '</div>';
    if (cd.lead) html += '<p class="compare-lead">' + escapeHtml(cd.lead) + '</p>';
    if (cd.columns && cd.rows && cd.rows.length) {
      html += '<div class="compare-scroll"><table class="compare-table"><thead><tr><th>对比项</th>';
      cd.columns.forEach(function (col) { html += '<th>' + escapeHtml(col) + '</th>'; });
      html += '</tr></thead><tbody>';
      cd.rows.forEach(function (row) {
        html += '<tr><td>' + escapeHtml(row.aspect) + '</td>';
        (row.cells || []).forEach(function (cell) { html += '<td>' + escapeHtml(cell) + '</td>'; });
        html += '</tr>';
      });
      html += '</tbody></table></div>';
    }
    if (cd.examples && cd.examples.length) {
      html += '<div class="compare-examples">';
      cd.examples.forEach(function (ex) {
        html += '<div class="compare-example"><strong>' + escapeHtml(ex.title || '') + '</strong>' + escapeHtml(ex.text || '') + '</div>';
      });
      html += '</div>';
    }
    if (cd.note) html += '<p class="compare-note">' + escapeHtml(cd.note) + '</p>';
    html += '</div>';
    return html;
  }

  function renderLesson(course) {
    state.lastLesson = course.id;
    saveState();
    var c1 = course.principle || {};
    var c2 = course.example || {};
    var c3 = course.misconception || {};
    var c4 = course.caseStudy || {};
    var done = isLessonComplete(course);
    var note = state.notes[course.id] || '';

    var html = '<div class="course-head">' +
      '<div class="eyebrow">' + escapeHtml(course.moduleTitle) + '</div>' +
      '<h1>' + escapeHtml(course.title) + '</h1>' +
      '<p>' + escapeHtml(course.summary) + '</p>' +
      '<div class="head-meta">' +
      '<span class="pill brand">5 张交互卡片</span>' +
      '<span class="pill">四步闭环教学法</span>' +
      '<span class="pill completion-pill ' + (done ? 'good' : '') + '">' + (done ? '✓ 已完成' : '待完成 3 道测验') + '</span>' +
      '</div></div>';

    /* 卡片一 */
    html += '<section class="card">' +
      '<div class="card-head"><div class="card-num">1</div><div><div class="card-label">MIT Sloan 思路</div><h2>第一性原理与现金流时间轴</h2></div></div>' +
      '<p class="one-liner">' + escapeHtml(c1.oneLine || '') + '</p>' +
      '<p class="body-text">' + escapeHtml(c1.explain || '') + '</p>' +
      (c1.formula ? '<div class="formula-box">' + escapeHtml(c1.formula) + '</div>' : '') +
      (c1.conceptDiff ? renderConceptDiff(c1.conceptDiff) : '') +
      (c1.timeline ? '<div class="timeline-wrap"><p class="tl-title">' + escapeHtml(c1.timeline.title || '') + '</p>' +
        '<div class="timeline-scroll">' + renderTimeline(c1.timeline) + '</div>' +
        '<p class="tl-caption">' + escapeHtml(c1.timeline.caption || '') + '</p>' +
        (c1.timeline.note ? '<div class="tl-note">' + escapeHtml(c1.timeline.note) + '</div>' : '') +
        '</div>' : '') +
      '</section>';

    /* 卡片二 */
    html += '<section class="card">' +
      '<div class="card-head"><div class="card-num">2</div><div><div class="card-label">Wharton Worked Example</div><h2>带步骤的数值推演</h2></div></div>' +
      '<h3 class="mt8" style="margin-bottom:4px;font-size:15px">' + escapeHtml(c2.title || '') + '</h3>' +
      '<p class="setup">' + escapeHtml(c2.setup || '') + '</p>' +
      '<div class="step-list" id="stepList">';
    (c2.steps || []).forEach(function (s, i) {
      html += '<div class="step-item hidden" data-step="' + i + '">' +
        '<div class="step-title">' + escapeHtml(s.title) + '</div>' +
        '<div class="step-text">' + escapeHtml(s.text) + '</div>' +
        '<div class="step-formula">' + escapeHtml(s.formula) + '</div></div>';
    });
    html += '</div><div class="step-actions">' +
      '<button class="btn" id="nextStepBtn">下一步 · 展开第 1 步</button>' +
      '<button class="btn secondary" id="resetStepsBtn">重置演示</button>' +
      '<span class="muted small" id="stepProgress">已展开 0 / ' + (c2.steps || []).length + ' 步</span>' +
      '</div>' +
      '<div class="conclusion hidden" id="exampleConclusion">' + escapeHtml(c2.conclusion || '') + '</div>' +
      '</section>';

    /* 卡片三 */
    html += '<section class="card">' +
      '<div class="card-head"><div class="card-num">3</div><div><div class="card-label">Misconception & Stress Test</div><h2>迷你压力测试 / 概念纠错</h2></div></div>' +
      '<div class="trap-grid">';
    (c3.traps || []).forEach(function (t) {
      html += '<div class="trap myth"><h4>❌ 新手常见错误想法</h4><p>' + escapeHtml(t.myth) + '</p></div>' +
        '<div class="trap truth"><h4>✅ 金融学真相与反例</h4><p>' + escapeHtml(t.truth) + '</p></div>';
    });
    html += '</div>';
    if (c3.slider) html += buildSliderHtml(c3.slider);
    html += '</section>';

    /* 卡片四 */
    html += '<section class="card">' +
      '<div class="card-head"><div class="card-num">4</div><div><div class="card-label">Yale / HBS Case Study</div><h2>真实 / 经典宏观案例决策</h2></div></div>' +
      '<h3 class="mt8" style="margin-bottom:6px;font-size:15px">' + escapeHtml(c4.title || '') + '</h3>' +
      '<div class="case-scenario">' + escapeHtml(c4.scenario || '') + '</div>' +
      '<p class="case-question">' + escapeHtml(c4.question || '') + '</p>' +
      '<div class="option-list" id="caseOptions">';
    (c4.options || []).forEach(function (o, i) {
      html += '<button class="option" data-case-idx="' + i + '">' +
        '<span class="option-key">' + escapeHtml(o.label || String.fromCharCode(65 + i)) + '</span>' +
        '<span class="option-body"><span class="option-text">' + escapeHtml(o.text) + '</span>' +
        '<span class="option-feedback hidden" data-case-feedback="' + i + '">' + escapeHtml(o.feedback || '') + '</span></span></button>';
    });
    html += '</div><div class="step-actions">' +
      '<button class="btn" id="caseSubmitBtn" disabled>提交选择</button>' +
      '<button class="btn secondary hidden" id="caseResetBtn">重新选择</button>' +
      '</div>' +
      '<div class="conclusion case-takeaway hidden" id="caseTakeaway">' + escapeHtml(c4.takeaway || '') + '</div>' +
      '</section>';

    /* 卡片五 */
    html += '<section class="card">' +
      '<div class="card-head"><div class="card-num">5</div><div><div class="card-label">随堂验收 & Feynman</div><h2>随堂验收测验 & 费曼自检</h2></div></div>' +
      '<div id="quizList">';
    (course.quiz || []).forEach(function (q, i) {
      html += buildQuizItem(q, i);
    });
    html += '</div>' +
      '<div class="feynman-box">' +
      '<h3>🧠 费曼一句话总结</h3>' +
      '<p>' + escapeHtml((course.feynman || {}).prompt || '') + '</p>' +
      '<textarea class="feynman-input" id="feynmanInput" placeholder="用你自己的大白话写下来，保存到本地笔记…">' + escapeHtml(note) + '</textarea>' +
      '<div class="feynman-actions">' +
      '<button class="btn" id="saveNoteBtn">保存到我的笔记</button>' +
      '<span class="muted small" id="noteSavedHint">' + (note ? '已保存过笔记' : '尚未保存') + '</span>' +
      '</div>' +
      '<details class="feynman-ref"><summary>可折叠参考答案</summary><p>' + escapeHtml((course.feynman || {}).reference || '') + '</p></details>' +
      '</div></section>';

    $('#main').innerHTML = html;

    /* --- 绑定：卡片二逐步展开 --- */
    var steps = $all('.step-item');
    var revealed = 0;
    var nextBtn = $('#nextStepBtn');
    var progress = $('#stepProgress');
    var conclusion = $('#exampleConclusion');
    function updateSteps() {
      if (!nextBtn) return;
      if (revealed >= steps.length) {
        nextBtn.disabled = true;
        nextBtn.textContent = '已全部展开';
        if (conclusion) conclusion.classList.remove('hidden');
      } else {
        nextBtn.disabled = false;
        nextBtn.textContent = '下一步 · 展开第 ' + (revealed + 1) + ' 步';
      }
      if (progress) progress.textContent = '已展开 ' + revealed + ' / ' + steps.length + ' 步';
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        if (revealed < steps.length) {
          steps[revealed].classList.remove('hidden');
          revealed++;
          updateSteps();
        }
      });
    }
    var resetBtn = $('#resetStepsBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        revealed = 0;
        steps.forEach(function (s) { s.classList.add('hidden'); });
        if (conclusion) conclusion.classList.add('hidden');
        updateSteps();
      });
    }
    updateSteps();

    /* --- 绑定：卡片三滑块 --- */
    if (c3.slider) {
      var sliderInput = $('#lessonSlider');
      var sliderValue = $('#sliderValue');
      var sliderBox = $('#sliderResult');
      var onSlide = function () {
        var v = Number(sliderInput.value);
        if (sliderValue) sliderValue.textContent = v + (c3.slider.unit || '');
        renderSliderResult(c3.slider, v, sliderBox);
      };
      if (sliderInput) {
        sliderInput.addEventListener('input', onSlide);
        onSlide();
      }
    }

    /* --- 绑定：卡片四案例选择 --- */
    var caseOptions = $all('.option');
    var caseSubmit = $('#caseSubmitBtn');
    var caseReset = $('#caseResetBtn');
    var caseTakeaway = $('#caseTakeaway');
    var selectedCase = null;
    var caseSubmitted = false;
    function resetCase() {
      selectedCase = null; caseSubmitted = false;
      caseOptions.forEach(function (el) {
        el.classList.remove('selected', 'correct', 'wrong');
        var fb = $('.option-feedback', el);
        if (fb) fb.classList.add('hidden');
      });
      if (caseSubmit) { caseSubmit.disabled = true; caseSubmit.textContent = '提交选择'; caseSubmit.classList.remove('hidden'); }
      if (caseReset) caseReset.classList.add('hidden');
      if (caseTakeaway) caseTakeaway.classList.add('hidden');
    }
    caseOptions.forEach(function (el) {
      el.addEventListener('click', function () {
        if (caseSubmitted) return;
        selectedCase = Number(el.getAttribute('data-case-idx'));
        caseOptions.forEach(function (x) { x.classList.remove('selected'); });
        el.classList.add('selected');
        if (caseSubmit) caseSubmit.disabled = false;
      });
    });
    if (caseSubmit) {
      caseSubmit.addEventListener('click', function () {
        if (selectedCase == null || caseSubmitted) return;
        caseSubmitted = true;
        caseSubmit.disabled = true;
        caseSubmit.textContent = '已提交';
        caseOptions.forEach(function (el, i) {
          var opt = c4.options[i];
          var fb = $('.option-feedback', el);
          if (fb) fb.classList.remove('hidden');
          if (opt.correct) el.classList.add('correct');
          if (i === selectedCase && !opt.correct) el.classList.add('wrong');
        });
        if (caseTakeaway) caseTakeaway.classList.remove('hidden');
        if (caseReset) caseReset.classList.remove('hidden');
      });
    }
    if (caseReset) caseReset.addEventListener('click', resetCase);

    /* --- 绑定：卡片五测验（事件委托） --- */
    function updateCompletionPill(c) {
      var pill = $('.completion-pill');
      if (!pill) return;
      var isDone = isLessonComplete(c);
      pill.className = 'pill completion-pill' + (isDone ? ' good' : '');
      pill.textContent = isDone ? '✓ 已完成' : '待完成 3 道测验';
    }
    var quizList = $('#quizList');
    if (quizList) {
      quizList.addEventListener('click', function (ev) {
        var optBtn = ev.target.closest('[data-quiz-opt]');
        if (optBtn) {
          var qid = optBtn.getAttribute('data-quiz-opt');
          var idx = Number(optBtn.getAttribute('data-idx'));
          if (state.quiz[qid]) return;
          var info = questionMap[qid];
          if (!info) return;
          var correct = idx === info.q.answer;
          state.quiz[qid] = { lessonId: course.id, selected: idx, correct: correct };
          if (correct) {
            delete state.wrongBook[qid];
            toast('回答正确！', 'good');
          } else {
            state.wrongBook[qid] = { lessonId: course.id, selected: idx };
            toast('回答错误，已自动进入错题本', 'bad');
          }
          saveState();
          var item = optBtn.closest('.quiz-item');
          if (item) {
            var idxInCourse = course.quiz.findIndex(function (q) { return q.id === qid; });
            item.outerHTML = buildQuizItem(info.q, idxInCourse);
          }
          renderSidebar(course.id);
          updateCompletionPill(course);
          return;
        }
        var retryBtn = ev.target.closest('[data-quiz-retry]');
        if (retryBtn) {
          var rqid = retryBtn.getAttribute('data-quiz-retry');
          var rinfo = questionMap[rqid];
          delete state.quiz[rqid];
          saveState();
          var ritem = retryBtn.closest('.quiz-item');
          if (ritem && rinfo) {
            var ridx = course.quiz.findIndex(function (q) { return q.id === rqid; });
            ritem.outerHTML = buildQuizItem(rinfo.q, ridx);
          }
          renderSidebar(course.id);
          updateCompletionPill(course);
          toast('已重置本题，可重新作答');
        }
      });
    }

    /* --- 绑定：费曼笔记 --- */
    var saveBtn = $('#saveNoteBtn');
    var noteInput = $('#feynmanInput');
    var savedHint = $('#noteSavedHint');
    if (saveBtn && noteInput) {
      saveBtn.addEventListener('click', function () {
        var val = noteInput.value.trim();
        if (val) {
          state.notes[course.id] = val;
          saveState();
          if (savedHint) savedHint.textContent = '已保存 · ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
          toast('费曼笔记已保存到本地', 'good');
        } else {
          delete state.notes[course.id];
          saveState();
          if (savedHint) savedHint.textContent = '尚未保存';
          toast('内容为空，已清除本课笔记');
        }
      });
    }
  }

  /* ---------------- 实验室 ---------------- */
  function renderLabs() {
    if (window.SIMULATORS && typeof window.SIMULATORS.render === 'function') {
      window.SIMULATORS.render($('#main'));
    } else {
      $('#main').innerHTML = '<div class="empty-state">实验室脚本未加载</div>';
    }
  }

  /* ---------------- 黑话字典 ---------------- */
  function renderGlossary() {
    $('#main').innerHTML = '<div class="page-head"><h1>📖 金融黑话速查字典</h1>' +
      '<p>共 ' + glossary.length + ' 个核心词条，支持关键词实时搜索；点击“去对应课程”可直接跳转学习。</p></div>' +
      '<div class="search-box"><input type="search" id="glossarySearch" placeholder="输入关键词，如：久期、夏普、折现、逆回购…" autocomplete="off">' +
      '<button class="btn secondary" id="glossaryClear">清空</button></div>' +
      '<div class="glossary-grid" id="glossaryGrid"></div>';
    var grid = $('#glossaryGrid');
    var input = $('#glossarySearch');
    function draw() {
      var q = input.value.trim().toLowerCase();
      var list = glossary.filter(function (g) {
        if (!q) return true;
        return (g.term + ' ' + g.plain + ' ' + (g.formula || '')).toLowerCase().indexOf(q) !== -1;
      });
      if (!list.length) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">没有找到匹配词条，换个关键词试试。</div>';
        return;
      }
      grid.innerHTML = list.map(function (g) {
        var c = courseById[g.lessonId];
        return '<article class="term-card">' +
          '<h3>' + escapeHtml(g.term) + '</h3>' +
          '<p class="term-plain">' + escapeHtml(g.plain) + '</p>' +
          (g.formula ? '<div class="term-formula">' + escapeHtml(g.formula) + '</div>' : '') +
          (c ? '<button class="term-link" data-goto-lesson="' + g.lessonId + '">去对应课程：' + escapeHtml(c.title) + ' →</button>' : '') +
          '</article>';
      }).join('');
    }
    input.addEventListener('input', draw);
    $('#glossaryClear').addEventListener('click', function () { input.value = ''; draw(); input.focus(); });
    grid.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-goto-lesson]');
      if (btn) location.hash = '#/lesson/' + btn.getAttribute('data-goto-lesson');
    });
    draw();
  }

  /* ---------------- 错题本 ---------------- */
  function renderWrongbook() {
    var entries = Object.keys(state.wrongBook).map(function (qid) {
      return { qid: qid, item: state.wrongBook[qid], info: questionMap[qid] };
    }).filter(function (x) { return x.info; });

    var html = '<div class="page-head"><h1>📕 错题本</h1><p>答错自动收录；支持重做，答对后自动移出错题本。共 ' + entries.length + ' 题。</p></div>';
    if (!entries.length) {
      html += '<div class="empty-state">太棒了，目前没有错题！<br><button class="btn secondary mt12" onclick="location.hash=\'#/lesson/' + (state.lastLesson || courses[0].id) + '\'">继续学习</button></div>';
      $('#main').innerHTML = html;
      return;
    }
    entries.forEach(function (e) {
      var q = e.info.q;
      var course = e.info.course;
      var feedback = wrongFeedback[e.qid];
      var opts = '';
      q.options.forEach(function (text, i) {
        var cls = 'wrong-opt';
        if (feedback != null) {
          if (i === feedback) cls += ' wrong';
          if (i === q.answer && feedback !== q.answer) cls += ' correct';
        }
        opts += '<button class="' + cls + '" data-wrong-opt="' + e.qid + '" data-idx="' + i + '">' +
          '<strong>' + String.fromCharCode(65 + i) + '.</strong> ' + escapeHtml(text) + '</button>';
      });
      html += '<article class="wrong-card">' +
        '<div class="wrong-head"><span class="tag">' + escapeHtml(course.title) + '</span>' +
        '<button class="btn ghost small" data-goto-lesson="' + course.id + '">回到课程</button></div>' +
        '<p class="wrong-q">' + escapeHtml(q.question) + '</p>' +
        '<div class="wrong-options">' + opts + '</div>' +
        (feedback != null ? '<div class="wrong-explain">' +
          (feedback === q.answer ? '✅ 答对了！已移出错题本。' : '❌ 又答错了。正确选项是 ' + String.fromCharCode(65 + q.answer) + '。解析：' + escapeHtml(q.explanation)) +
          '</div>' : '<p class="muted small">点击一个选项重新作答，答对即移出错题本。</p>') +
        '</article>';
    });
    $('#main').innerHTML = html;
  }
  function bindMainDelegation() {
    var main = $('#main');
    if (!main) return;
    main.addEventListener('click', function (ev) {
      var goto = ev.target.closest('[data-goto-lesson]');
      if (goto) { location.hash = '#/lesson/' + goto.getAttribute('data-goto-lesson'); return; }
      var wopt = ev.target.closest('[data-wrong-opt]');
      if (wopt) {
        var qid = wopt.getAttribute('data-wrong-opt');
        var idx = Number(wopt.getAttribute('data-idx'));
        var info = questionMap[qid];
        if (!info) return;
        if (idx === info.q.answer) {
          delete state.wrongBook[qid];
          state.quiz[qid] = { lessonId: info.course.id, selected: idx, correct: true };
          delete wrongFeedback[qid];
          saveState();
          renderSidebar(state.lastLesson);
          renderWrongbook();
          toast('回答正确，已移出错题本！', 'good');
        } else {
          wrongFeedback[qid] = idx;
          state.quiz[qid] = { lessonId: info.course.id, selected: idx, correct: false };
          state.wrongBook[qid] = { lessonId: info.course.id, selected: idx };
          saveState();
          renderWrongbook();
          toast('再想想，看看下面的解析', 'bad');
        }
        return;
      }
      var delNote = ev.target.closest('[data-delete-note]');
      if (delNote) {
        var cid = delNote.getAttribute('data-delete-note');
        delete state.notes[cid];
        saveState();
        renderNotes();
        toast('已删除该课笔记');
      }
    });
  }

  /* ---------------- 费曼笔记 ---------------- */
  function renderNotes() {
    var ids = Object.keys(state.notes).filter(function (id) { return state.notes[id] && String(state.notes[id]).trim(); });
    var html = '<div class="page-head"><h1>📝 我的费曼笔记</h1><p>每节课的大白话总结保存在本机；建议定期点击右上角“导出”备份为 JSON。</p></div>';
    if (!ids.length) {
      html += '<div class="empty-state">还没有保存过费曼笔记。<br>打开任意一节课，在最下方写下你的大白话理解并保存。</div>';
      $('#main').innerHTML = html;
      return;
    }
    ids.forEach(function (id) {
      var c = courseById[id];
      if (!c) return;
      html += '<article class="note-card">' +
        '<div class="wrong-head"><h3>' + escapeHtml(c.title) + '</h3>' +
        '<div><button class="btn ghost small" data-goto-lesson="' + c.id + '">回到课程</button> ' +
        '<button class="btn ghost small" data-delete-note="' + c.id + '">删除</button></div></div>' +
        '<p class="note-text">' + escapeHtml(state.notes[id]) + '</p>' +
        '<div class="note-meta">' + escapeHtml(c.moduleTitle) + '</div>' +
        '</article>';
    });
    $('#main').innerHTML = html;
  }

  /* ---------------- 导入 / 导出 ---------------- */
  function exportData() {
    var payload = { app: 'FinLearn_App', version: 1, exportedAt: new Date().toISOString(), state: state };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var d = new Date();
    var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    var a = document.createElement('a');
    a.href = url;
    a.download = '金融学习备份_' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出学习数据备份', 'good');
  }
  function importData(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var incoming = parsed && parsed.state ? parsed.state : parsed;
        if (!incoming || typeof incoming !== 'object') throw new Error('bad format');
        if (!window.confirm('导入将覆盖当前的学习进度、错题本和笔记，确定继续吗？')) return;
        var next = defaultState();
        if (incoming.quiz && typeof incoming.quiz === 'object') next.quiz = incoming.quiz;
        if (incoming.wrongBook && typeof incoming.wrongBook === 'object') next.wrongBook = incoming.wrongBook;
        if (incoming.notes && typeof incoming.notes === 'object') next.notes = incoming.notes;
        if (incoming.theme === 'dark' || incoming.theme === 'light') next.theme = incoming.theme;
        if (incoming.lastLesson && courseById[incoming.lastLesson]) next.lastLesson = incoming.lastLesson;
        state = next;
        wrongFeedback = {};
        saveState();
        applyTheme();
        render();
        toast('导入成功，已恢复学习数据', 'good');
      } catch (e) {
        toast('导入失败：JSON 文件格式不正确', 'bad');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ---------------- 路由与渲染 ---------------- */
  function parseRoute() {
    var hash = location.hash.replace(/^#\/?/, '');
    if (!hash) return { name: 'course', lessonId: state.lastLesson || (courses[0] && courses[0].id) };
    if (hash.indexOf('lesson/') === 0) {
      var id = hash.slice(7);
      if (courseById[id]) return { name: 'course', lessonId: id };
      return { name: 'course', lessonId: state.lastLesson || (courses[0] && courses[0].id) };
    }
    if (['labs', 'glossary', 'wrongbook', 'notes'].indexOf(hash) !== -1) return { name: hash };
    return { name: 'course', lessonId: state.lastLesson || (courses[0] && courses[0].id) };
  }
  function setActiveNav(routeName) {
    $all('.nav-btn').forEach(function (b) {
      var r = b.getAttribute('data-route');
      var active = (routeName === 'course' && r === 'course') || r === routeName;
      b.classList.toggle('active', active);
    });
  }
  function render() {
    var route = parseRoute();
    setActiveNav(route.name);
    if (route.name === 'course') {
      var course = courseById[route.lessonId] || courses[0];
      if (!course) {
        $('#main').innerHTML = '<div class="empty-state">课程数据未加载</div>';
        return;
      }
      renderSidebar(course.id);
      renderLesson(course);
    } else if (route.name === 'labs') {
      renderSidebar(null);
      renderLabs();
    } else if (route.name === 'glossary') {
      renderSidebar(null);
      renderGlossary();
    } else if (route.name === 'wrongbook') {
      renderSidebar(null);
      renderWrongbook();
    } else if (route.name === 'notes') {
      renderSidebar(null);
      renderNotes();
    }
    window.scrollTo(0, 0);
  }

  function init() {
    applyTheme();
    bindMainDelegation();
    renderSidebar(state.lastLesson);

    $('#brandHome').addEventListener('click', function () {
      location.hash = '#/lesson/' + (state.lastLesson || (courses[0] && courses[0].id));
    });
    $('#topnav').addEventListener('click', function (ev) {
      var btn = ev.target.closest('.nav-btn');
      if (!btn) return;
      var r = btn.getAttribute('data-route');
      if (r === 'course') location.hash = '#/lesson/' + (state.lastLesson || (courses[0] && courses[0].id));
      else location.hash = '#/' + r;
    });
    $('#sidebar').addEventListener('click', function (ev) {
      var link = ev.target.closest('[data-lesson]');
      if (link) location.hash = '#/lesson/' + link.getAttribute('data-lesson');
    });
    $('#themeBtn').addEventListener('click', function () {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
    });
    var fullscreenBtn = $('#fullscreenBtn');
    function syncFullscreenBtn() {
      if (fullscreenBtn) fullscreenBtn.textContent = document.fullscreenElement ? '⛶ 退出全屏' : '⛶ 全屏';
    }
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', function () {
        if (document.fullscreenElement) {
          document.exitFullscreen();
        } else if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen();
        }
      });
      document.addEventListener('fullscreenchange', syncFullscreenBtn);
      syncFullscreenBtn();
    }
    $('#exportBtn').addEventListener('click', exportData);
    $('#importBtn').addEventListener('click', function () { $('#importFile').click(); });
    $('#importFile').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (f) importData(f);
      ev.target.value = '';
    });
    window.addEventListener('hashchange', render);
    if (!location.hash) {
      location.hash = '#/lesson/' + (state.lastLesson || (courses[0] && courses[0].id));
    }
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
