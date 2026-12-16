/*
 * Learning by Doing – játékmotor
 * Nézetek: főoldal (tantárgy) → beállítás (témakörök + játéktípus) → játék → eredmény
 * Segítség (villanykörte): induláskor 1, minden 3 segítség nélkül, hibátlanul
 * megoldott feladat után +1, legfeljebb 3. Használatakor a megoldás zölden jelenik meg.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- konstansok
  var HINT_START = 1;
  var HINT_MAX = 3;
  var SOLVES_PER_HINT = 3;
  var STORE_KEY = 'lbd-allapot-v1';
  var MAX_PAIRS = 6;
  var MAX_ORDER = 7;

  var TYPES = {
    quiz:      { label: 'Kvíz',              ico: '❓', desc: 'Feleletválasztós kérdések' },
    truefalse: { label: 'Igaz vagy hamis',   ico: '⚖️', desc: 'Döntsd el az állításról' },
    matching:  { label: 'Párosítás',         ico: '🔗', desc: 'Kösd össze, ami összetartozik' },
    cloze:     { label: 'Szövegkiegészítés', ico: '✏️', desc: 'Töltsd ki a hiányzó szavakat' },
    ordering:  { label: 'Sorrend',           ico: '🔢', desc: 'Állítsd helyes sorrendbe' },
    riddle:    { label: 'Találós kérdés',    ico: '🧩', desc: 'Találd ki a fogalmat' }
  };
  var TYPE_ORDER = ['quiz', 'truefalse', 'matching', 'cloze', 'ordering', 'riddle'];
  var SUBJECT_ICONS = { 'eu-jog': '🇪🇺', 'polgari-eljarasjog': '⚖️', 'polgari-jog': '📜' };
  var TEMAKOR_SUBJECTS = { 'polgari-eljarasjog': true }; // ezeknél "témakör", máshol "tétel"

  var BULB_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="glass" d="M12 2a7 7 0 0 0-4.2 12.6c.7.5 1.2 1.4 1.2 2.3V18h6v-1.1c0-.9.5-1.8 1.2-2.3A7 7 0 0 0 12 2z"/>' +
    '<rect class="base" x="9" y="19" width="6" height="1.6" rx=".8"/><rect class="base" x="10" y="21.2" width="4" height="1.6" rx=".8"/></svg>';

  // ---------------------------------------------------------------- segédek
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function norm(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9%]+/g, ' ').trim();
  }
  function sampleKeepOrder(items, n) {
    if (items.length <= n) return items.slice();
    var idx = shuffle(items.map(function (_, i) { return i; })).slice(0, n).sort(function (a, b) { return a - b; });
    return idx.map(function (i) { return items[i]; });
  }

  // ---------------------------------------------------------------- tárolás
  var store = (function () {
    var data;
    function fresh() { return { hints: HINT_START, solved: 0, topics: {}, played: 0 }; }
    function load() {
      try { data = JSON.parse(localStorage.getItem(STORE_KEY)) || fresh(); } catch (e) { data = fresh(); }
      if (typeof data.hints !== 'number') data.hints = HINT_START;
      if (typeof data.solved !== 'number') data.solved = 0;
      data.topics = data.topics || {};
    }
    function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { /* privát mód */ } }
    load();
    return {
      get: function () { return data; },
      save: save,
      reset: function () { data = fresh(); save(); }
    };
  })();

  // ---------------------------------------------------------------- tananyag
  var library = window.LbdParser.buildLibrary(window.TANANYAG_MD || []);
  function findSubject(id) { return library.filter(function (s) { return s.id === id; })[0]; }
  function topicLabel(t) {
    if (TEMAKOR_SUBJECTS[t.subject]) return t.number + '. témakör';
    return (t.series ? t.series + '/' : '') + t.number + '. tétel';
  }

  // ---------------------------------------------------------------- feladatgenerálás
  function tasksOfTopic(topic, type, allTopics) {
    var tasks = [];
    var base = { topic: topic };
    function add(o) { var t = Object.assign({}, base, o); tasks.push(t); }

    if (type === 'quiz') topic.quiz.forEach(function (q) { add({ type: 'quiz', data: q }); });
    if (type === 'truefalse') topic.truefalse.forEach(function (q) { add({ type: 'truefalse', data: q }); });
    if (type === 'matching') {
      // a 3-nál kevesebb párból álló készleteket egy közös feladatba vonjuk össze
      var small = [];
      topic.matching.forEach(function (m) {
        if (m.pairs.length >= 3) add({ type: 'matching', data: m });
        else small = small.concat(m.pairs);
      });
      if (small.length) add({ type: 'matching', data: { title: 'Párosítsd az összetartozó fogalmakat!', pairs: small } });
    }
    if (type === 'ordering') topic.ordering.forEach(function (o) { add({ type: 'ordering', data: o }); });
    if (type === 'riddle') topic.riddle.forEach(function (r) { add({ type: 'riddle', data: r }); });
    if (type === 'cloze') {
      var pool = [];
      allTopics.forEach(function (t) {
        t.cloze.forEach(function (c) { c.parts.forEach(function (p) { if (p.gap) pool.push(p.gap); }); });
      });
      topic.cloze.forEach(function (c) { add({ type: 'cloze', data: c, distractorPool: pool }); });
    }
    return tasks;
  }

  function buildRound(topics, types, count) {
    var byType = {};
    types.forEach(function (ty) {
      var list = [];
      topics.forEach(function (t) { list = list.concat(tasksOfTopic(t, ty, topics)); });
      if (list.length) byType[ty] = shuffle(list);
    });
    var keys = Object.keys(byType);
    var round = [];
    // típusonként felváltva (vegyes módban változatos legyen)
    while (round.length < count && keys.length) {
      keys = shuffle(keys);
      for (var i = 0; i < keys.length && round.length < count; i++) {
        var k = keys[i];
        if (byType[k].length) round.push(byType[k].pop());
      }
      keys = keys.filter(function (k) { return byType[k].length; });
    }
    return shuffle(round);
  }

  function countTasks(topics, types) {
    var n = 0;
    topics.forEach(function (t) {
      types.forEach(function (ty) { n += tasksOfTopic(t, ty, [t]).length; });
    });
    return n;
  }

  // ---------------------------------------------------------------- UI: villanykörték
  function renderHints(pop) {
    var d = store.get();
    var bulbs = '';
    for (var i = 0; i < HINT_MAX; i++) {
      bulbs += '<span class="bulb' + (i < d.hints ? ' on' : '') + (pop && i === d.hints - 1 ? ' pop' : '') + '">' + BULB_SVG + '</span>';
    }
    var dots = '';
    var prog = d.hints >= HINT_MAX ? SOLVES_PER_HINT : d.solved;
    for (var j = 0; j < SOLVES_PER_HINT; j++) dots += '<span class="dot' + (j < prog ? ' full' : '') + '"></span>';
    $('#hints').innerHTML =
      '<div class="hint-progress" title="Minden ' + SOLVES_PER_HINT + ' segítség nélkül, hibátlanul megoldott feladat után +1 villanykörte (max. ' + HINT_MAX + ')">' +
      '<span class="label">' + (d.hints >= HINT_MAX ? 'Tele vagy segítséggel' : 'Következő villanykörte:') + '</span>' +
      '<span class="dots">' + dots + '</span></div>' +
      '<div class="bulbs" title="Elérhető segítségek: ' + d.hints + '/' + HINT_MAX + '">' + bulbs + '</div>';
  }

  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2300);
  }

  // ---------------------------------------------------------------- nézetek
  var app = $('#app');
  var state = { view: 'home', subject: null, selected: {}, types: [], count: 10, game: null };

  function go(view) { state.view = view; render(); window.scrollTo(0, 0); }

  function render() {
    renderHints();
    if (state.view === 'home') return renderHome();
    if (state.view === 'setup') return renderSetup();
    if (state.view === 'study') return renderStudy();
    if (state.view === 'game') return renderGame();
    if (state.view === 'result') return renderResult();
  }

  // ---- főoldal
  function renderHome() {
    if (!library.length) {
      app.innerHTML = '<div class="card empty-state"><h2>Nincs betöltött tananyag</h2>' +
        '<p>Futtasd a <code>build.ps1</code> szkriptet, amely a <code>tananyag/*.md</code> fájlokból elkészíti a <code>js/tananyag.js</code>-t.</p></div>';
      return;
    }
    var html = '<h1>Tanulj játszva! 🎓</h1>' +
      '<p class="lead">Válassz tantárgyat, majd tételt vagy témakört – vagy játssz minden témából vegyesen.</p>' +
      '<div class="subjects">';
    library.forEach(function (s) {
      var total = countTasks(s.topics, TYPE_ORDER);
      html += '<button class="subject" data-action="subject" data-id="' + esc(s.id) + '">' +
        '<div class="icon">' + (SUBJECT_ICONS[s.id] || '📘') + '</div>' +
        '<h3>' + esc(s.name) + '</h3>' +
        '<p>' + s.topics.length + ' ' + (TEMAKOR_SUBJECTS[s.id] ? 'témakör' : 'tétel') + ' · ' + total + ' feladat</p></button>';
    });
    html += '</div><div class="howto">' +
      '<div class="card"><b>❓ ⚖️ 🔗 ✏️ 🔢 🧩</b>Kvíz, igaz-hamis, párosítás, szövegkiegészítés, sorrend és találós kérdés.</div>' +
      '<div class="card"><b>💡 Villanykörte</b>Ha elakadsz, kérj segítséget: a megoldás zölden jelenik meg. Kezdetben 1 van, legfeljebb 3 gyűjthető.</div>' +
      '<div class="card"><b>⭐ Gyűjtsd a villanykörtéket</b>Minden ' + SOLVES_PER_HINT + ' segítség nélkül, hibátlanul megoldott feladat +1 villanykörtét ér.</div>' +
      '</div>';
    app.innerHTML = html;
  }

  // ---- beállítás
  function selectedTopics() {
    return state.subject.topics.filter(function (t) { return state.selected[t.id]; });
  }

  function renderSetup() {
    var s = state.subject;
    var d = store.get();
    var sel = selectedTopics();
    var html = '<div class="crumbs"><button data-action="home">Főoldal</button> › ' + esc(s.name) + '</div>' +
      '<h1>' + esc(s.name) + '</h1>' +
      '<p class="lead">Jelöld ki, melyik ' + (TEMAKOR_SUBJECTS[s.id] ? 'témakörből' : 'tételből') + ' szeretnél gyakorolni, és válassz játéktípust.</p>';

    html += '<h2>1. ' + (TEMAKOR_SUBJECTS[s.id] ? 'Témakörök' : 'Tételek') + '</h2><div class="topic-tools">' +
      '<button class="btn small" data-action="sel-all">Mindet kijelöl (vegyes)</button>' +
      seriesButtons(s) +
      '<button class="btn small" data-action="sel-none">Kijelölés törlése</button>' +
      '<span class="muted" style="align-self:center;font-size:14px">' + sel.length + ' kijelölve</span></div><div class="topics">';
    s.topics.forEach(function (t) {
      var st = d.topics[t.id];
      var pct = st && st.total ? Math.round(100 * st.correct / st.total) : null;
      html += '<label class="topic' + (state.selected[t.id] ? ' sel' : '') + '">' +
        '<input type="checkbox" data-action="toggle" data-id="' + esc(t.id) + '"' + (state.selected[t.id] ? ' checked' : '') + '>' +
        '<div style="flex:1"><div><span class="num">' + esc(topicLabel(t)) + '</span> <span class="title">' + esc(t.title) + '</span></div>' +
        '<div class="meta"><span>' + countTasks([t], TYPE_ORDER) + ' feladat</span>' +
        (pct === null ? '<span>még nem játszottad</span>' :
          '<span class="mastery" title="Helyes válaszok aránya"><span style="width:' + pct + '%"></span></span><span>' + pct + '%</span>') +
        '<button class="btn small study" data-action="study" data-id="' + esc(t.id) + '">📖 Összefoglaló</button></div></div></label>';
    });
    html += '</div>';

    html += '<h2>2. Játéktípus</h2><div class="modes">';
    html += modeButton('mixed', '🎲', 'Vegyes', 'Minden játéktípus', sel, TYPE_ORDER);
    TYPE_ORDER.forEach(function (ty) { html += modeButton(ty, TYPES[ty].ico, TYPES[ty].label, TYPES[ty].desc, sel, [ty]); });
    html += '</div>';

    var avail = countTasks(sel, state.types);
    html += '<div class="setup-bottom"><span>Feladatok száma:</span><div class="seg">';
    [5, 10, 20].forEach(function (n) {
      html += '<button data-action="count" data-n="' + n + '"' + (state.count === n ? ' class="sel"' : '') + '>' + n + '</button>';
    });
    html += '</div><button class="btn primary" data-action="start"' + (sel.length && avail ? '' : ' disabled') + '>▶ Játék indítása</button>' +
      '<span class="muted" style="font-size:14px">' + (sel.length ? avail + ' elérhető feladat' : 'Jelölj ki legalább egy témakört!') + '</span></div>';
    app.innerHTML = html;
  }

  /** Tételsoronként (pl. A, B) egy gyorsválasztó gomb, ha a tantárgyban van tételsor. */
  function seriesButtons(s) {
    var seen = [];
    s.topics.forEach(function (t) { if (t.series && seen.indexOf(t.series) === -1) seen.push(t.series); });
    return seen.map(function (ser) {
      return '<button class="btn small" data-action="sel-series" data-series="' + esc(ser) + '">Csak „' + esc(ser) + '” tételsor</button>';
    }).join('');
  }

  function modeButton(key, ico, label, desc, sel, types) {
    var isSel = key === 'mixed' ? state.types.length > 1 : (state.types.length === 1 && state.types[0] === key);
    var n = countTasks(sel, types);
    return '<button class="mode' + (isSel ? ' sel' : '') + '" data-action="mode" data-mode="' + key + '"' + (sel.length && !n ? ' disabled' : '') + '>' +
      '<div class="ico">' + ico + '</div><b>' + label + '</b><small>' + desc + (sel.length ? ' · ' + n : '') + '</small></button>';
  }

  // ---- összefoglaló
  function renderStudy() {
    var t = state.studyTopic;
    var html = '<div class="crumbs"><button data-action="home">Főoldal</button> › <button data-action="back-setup">' + esc(state.subject.name) + '</button> › ' + esc(topicLabel(t)) + '</div>' +
      '<h1>' + esc(topicLabel(t)) + '</h1><p class="lead">' + esc(t.title) + '</p><div class="card">';
    if (t.summary.length) {
      html += '<ul class="study-list">' + t.summary.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
    } else {
      html += '<p class="muted">Ehhez a témakörhöz nincs összefoglaló.</p>';
    }
    html += '</div><div class="setup-bottom"><button class="btn primary" data-action="play-topic" data-id="' + esc(t.id) + '">▶ Játék ebből (vegyes, 10 feladat)</button>' +
      '<button class="btn" data-action="back-setup">Vissza</button></div>';
    app.innerHTML = html;
  }

  // ---------------------------------------------------------------- játék
  function startGame(topics, types, count) {
    var tasks = buildRound(topics, types, count);
    if (!tasks.length) { toast('Nincs elérhető feladat ehhez a választáshoz.'); return; }
    state.game = { tasks: tasks, index: 0, score: 0, streak: 0, results: [], topics: topics, types: types, count: count };
    store.get().played++;
    store.save();
    go('game');
  }

  function current() { return state.game.tasks[state.game.index]; }

  function renderGame() {
    var g = state.game;
    var task = current();
    task.done = false;
    task.helped = false;
    var pct = Math.round(100 * g.index / g.tasks.length);
    var html = '<div class="game-head">' +
      '<button class="btn small" data-action="quit">✕ Kilépés</button>' +
      '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
      '<span class="muted" style="font-size:14px">' + (g.index + 1) + ' / ' + g.tasks.length + '</span>' +
      (g.streak >= 2 ? '<span class="streak-pill">🔥 ' + g.streak + '</span>' : '') +
      '<span class="score-pill">' + g.score + ' pont</span></div>' +
      '<div class="card task" id="task">' +
      '<div class="task-meta"><span class="tag type">' + TYPES[task.type].ico + ' ' + TYPES[task.type].label + '</span>' +
      '<span class="tag">' + esc(topicLabel(task.topic)) + '</span></div>' +
      '<div id="task-body"></div><div id="feedback"></div>' +
      '<div class="task-foot"><button class="btn hint" data-action="hint" id="hint-btn">' + BULB_SVG + ' Segítség <span id="hint-count"></span></button>' +
      '<div class="right" id="task-actions"></div></div></div>';
    app.innerHTML = html;
    updateHintButton();
    RENDERERS[task.type](task, $('#task-body'));
  }

  function updateHintButton() {
    var b = $('#hint-btn');
    if (!b) return;
    var n = store.get().hints;
    $('#hint-count').textContent = '(' + n + ')';
    b.disabled = n <= 0 || current().done;
    b.title = n <= 0 ? 'Nincs több villanykörtéd – oldj meg hibátlanul ' + SOLVES_PER_HINT + ' feladatot egy újért!' : 'A megoldás zölden megjelenik (1 villanykörte)';
  }

  function setActions(html) { $('#task-actions').innerHTML = html; }

  function useHint() {
    var task = current();
    var d = store.get();
    if (task.done || d.hints <= 0) return;
    d.hints--;
    store.save();
    task.helped = true;
    var extra = task.reveal() || "";
    finishTask("helped", extra);
  }

  /** result: 'correct' | 'partial' | 'wrong' | 'helped' */
  function finishTask(result, extra) {
    var g = state.game;
    var task = current();
    if (task.done) return;
    task.done = true;
    var d = store.get();
    var pts = { correct: 10, partial: 5, wrong: 0, helped: 0 }[result];
    g.score += pts + (result === 'correct' && g.streak >= 2 ? 2 : 0);
    g.streak = result === 'correct' ? g.streak + 1 : 0;
    var pill = $('.score-pill'); if (pill) pill.textContent = g.score + ' pont';
    g.results.push({ task: task, result: result });

    var ts = d.topics[task.topic.id] || (d.topics[task.topic.id] = { correct: 0, total: 0 });
    ts.total++;
    if (result === 'correct') ts.correct++;
    else if (result === 'partial') ts.correct += 0.5;

    var gained = false;
    if (result === 'correct' && d.hints < HINT_MAX) {
      d.solved++;
      if (d.solved >= SOLVES_PER_HINT) { d.solved = 0; d.hints++; gained = true; }
    }
    store.save();
    renderHints(gained);
    if (gained) toast('💡 +1 villanykörte! (' + d.hints + '/' + HINT_MAX + ')');
    updateHintButton();

    var fb = {
      correct: ['good', 'Helyes! 🎉'],
      partial: ['partial', 'Majdnem! Részben helyes.'],
      wrong: ['bad', 'Ez most nem sikerült.'],
      helped: ['help', '💡 Segítséggel – a helyes megoldás zölden látható.']
    }[result];
    $('#feedback').innerHTML = '<div class="feedback ' + fb[0] + '"><b>' + fb[1] + '</b>' + (extra || '') + '</div>';
    var last = g.index >= g.tasks.length - 1;
    setActions('<button class="btn primary" data-action="next" id="next-btn">' + (last ? 'Eredmény ›' : 'Tovább ›') + '</button>');
    var nb = $('#next-btn');
    if (nb) nb.focus();
  }

  function nextTask() {
    var g = state.game;
    if (g.index >= g.tasks.length - 1) return go('result');
    g.index++;
    renderGame();
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- feladattípusok
  var RENDERERS = {};

  // ---- kvíz
  RENDERERS.quiz = function (task, body) {
    var q = task.data;
    var opts = shuffle(q.options);
    var keys = 'ABCDEFGH';
    body.innerHTML = '<h3>' + esc(q.question) + '</h3><div class="options">' +
      opts.map(function (o, i) {
        return '<button class="opt" data-i="' + i + '"><span class="key">' + keys[i] + '</span><span>' + esc(o.text) + '</span></button>';
      }).join('') + '</div>';
    var btns = $all('.opt', body);
    function lock() { btns.forEach(function (b) { b.disabled = true; }); }
    function markCorrect(cls) {
      btns.forEach(function (b, i) { if (opts[i].correct) b.classList.add(cls); });
    }
    var expl = q.explanation ? '<div>' + esc(q.explanation) + '</div>' : '';
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () {
        if (task.done) return;
        lock();
        if (opts[i].correct) {
          b.classList.add('correct');
          finishTask('correct', expl);
        } else {
          b.classList.add('wrong');
          markCorrect('correct');
          var right = opts.filter(function (o) { return o.correct; })[0].text;
          finishTask('wrong', '<div>Helyes válasz: <span class="solution">' + esc(right) + '</span></div>' + expl);
        }
      });
    });
    task.reveal = function () { lock(); markCorrect('helped'); return expl; };
  };

  // ---- igaz-hamis
  RENDERERS.truefalse = function (task, body) {
    var q = task.data;
    body.innerHTML = '<h3>Igaz vagy hamis az alábbi állítás?</h3>' +
      '<div class="statement">' + esc(q.statement) + '</div>' +
      '<div class="tf-row"><button class="tf" data-v="1">✔ Igaz</button><button class="tf" data-v="0">✘ Hamis</button></div>';
    var btns = $all('.tf', body);
    var corr = q.correction ? '<div>Helyesen: ' + esc(q.correction) + '</div>' : '';
    function lock() { btns.forEach(function (b) { b.disabled = true; }); }
    function rightBtn() { return btns[q.answer ? 0 : 1]; }
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        if (task.done) return;
        lock();
        var v = b.getAttribute('data-v') === '1';
        if (v === q.answer) {
          b.classList.add('correct');
          finishTask('correct', q.answer ? '' : corr);
        } else {
          b.classList.add('wrong');
          rightBtn().classList.add('correct');
          finishTask('wrong', '<div>Az állítás <span class="solution">' + (q.answer ? 'IGAZ' : 'HAMIS') + '</span>.</div>' + corr);
        }
      });
    });
    task.reveal = function () {
      lock();
      rightBtn().classList.add('helped');
      return corr;
    };
  };

  // ---- párosítás
  RENDERERS.matching = function (task, body) {
    var pairs = shuffle(task.data.pairs).slice(0, MAX_PAIRS);
    var lefts = shuffle(pairs.map(function (p, i) { return { text: p.left, right: p.right, id: i }; }));
    var rights = shuffle(pairs.map(function (p, i) { return { text: p.right, id: i }; }));
    var mistakes = 0;
    var matched = 0;
    var activeLeft = null;
    body.innerHTML = '<h3>' + esc(task.data.title) + '</h3>' +
      '<div class="match-hint">Kattints egy bal oldali elemre, majd a hozzá tartozó jobb oldalira.</div>' +
      '<div class="match"><div class="match-col" id="mleft">' +
      lefts.map(function (l, i) { return '<button class="mitem" data-side="l" data-i="' + i + '">' + esc(l.text) + '</button>'; }).join('') +
      '</div><div class="match-col" id="mright">' +
      rights.map(function (r, i) { return '<button class="mitem" data-side="r" data-i="' + i + '">' + esc(r.text) + '</button>'; }).join('') +
      '</div></div>';
    var lbtn = $all('#mleft .mitem', body);
    var rbtn = $all('#mright .mitem', body);

    function pairUp(li, ri, cls) {
      matched++;
      var no = '<span class="pairno">' + matched + '</span>';
      lbtn[li].innerHTML = no + esc(lefts[li].text);
      rbtn[ri].innerHTML = no + esc(rights[ri].text);
      [lbtn[li], rbtn[ri]].forEach(function (b) { b.disabled = true; b.classList.remove('active'); b.classList.add('done', cls); });
      lefts[li].matched = true;
      rights[ri].matched = true;
    }

    lbtn.forEach(function (b, i) {
      b.addEventListener('click', function () {
        if (task.done || lefts[i].matched) return;
        lbtn.forEach(function (x) { x.classList.remove('active'); });
        activeLeft = i;
        b.classList.add('active');
      });
    });
    rbtn.forEach(function (b, i) {
      b.addEventListener('click', function () {
        if (task.done || rights[i].matched) return;
        if (activeLeft === null) { toast('Előbb válassz a bal oldali oszlopból!'); return; }
        if (lefts[activeLeft].right === rights[i].text) {
          pairUp(activeLeft, i, 'correct');
          activeLeft = null;
          if (matched === pairs.length) {
            var res = mistakes === 0 ? 'correct' : (mistakes <= 2 ? 'partial' : 'wrong');
            finishTask(res, mistakes ? '<div>Hibás próbálkozások: ' + mistakes + '</div>' : '');
          }
        } else {
          mistakes++;
          b.classList.add('shake');
          setTimeout(function () { b.classList.remove('shake'); }, 450);
        }
      });
    });

    task.reveal = function () {
      lefts.forEach(function (l, li) {
        if (l.matched) return;
        for (var ri = 0; ri < rights.length; ri++) {
          if (!rights[ri].matched && rights[ri].text === l.right) { pairUp(li, ri, 'helped'); break; }
        }
      });
    };
  };

  // ---- szövegkiegészítés
  RENDERERS.cloze = function (task, body) {
    var c = task.data;
    var answers = c.parts.filter(function (p) { return p.gap; }).map(function (p) { return p.gap; });
    var answerNorms = answers.map(norm);
    var distract = shuffle(task.distractorPool.filter(function (w) { return answerNorms.indexOf(norm(w)) === -1; }));
    var uniq = [];
    distract.forEach(function (w) { if (uniq.length < 3 && uniq.map(norm).indexOf(norm(w)) === -1) uniq.push(w); });
    var bank = shuffle(answers.concat(uniq));
    var fill = answers.map(function () { return null; }); // bank index per gap

    var gi = 0;
    body.innerHTML = '<h3>Egészítsd ki a mondatot!</h3><div class="cloze">' +
      c.parts.map(function (p) {
        return p.gap ? '<button class="gap empty" data-g="' + (gi++) + '">…</button>' : esc(p.t);
      }).join('') + '</div>' +
      '<div class="bank">' + bank.map(function (w, i) { return '<button class="chip" data-b="' + i + '">' + esc(w) + '</button>'; }).join('') + '</div>';
    var gaps = $all('.gap', body);
    var chips = $all('.chip', body);

    function refresh() {
      var next = fill.indexOf(null);
      gaps.forEach(function (g, i) {
        var bi = fill[i];
        g.textContent = bi === null ? '…' : bank[bi];
        g.classList.toggle('empty', bi === null);
        g.classList.toggle('next', i === next && !task.done);
      });
      chips.forEach(function (ch, i) { ch.classList.toggle('used', fill.indexOf(i) > -1); });
      setActions('<button class="btn primary" data-action="check"' + (next === -1 ? '' : ' disabled') + '>Ellenőrzés</button>');
    }
    chips.forEach(function (ch, i) {
      ch.addEventListener('click', function () {
        if (task.done) return;
        var next = fill.indexOf(null);
        if (next === -1 || fill.indexOf(i) > -1) return;
        fill[next] = i;
        refresh();
      });
    });
    gaps.forEach(function (g, i) {
      g.addEventListener('click', function () {
        if (task.done || fill[i] === null) return;
        fill[i] = null;
        refresh();
      });
    });
    task.check = function () {
      var good = 0;
      gaps.forEach(function (g, i) {
        var ok = norm(bank[fill[i]]) === answerNorms[i];
        if (ok) good++;
        g.classList.add(ok ? 'correct' : 'wrong');
        g.classList.remove('next');
        g.disabled = true;
      });
      chips.forEach(function (ch) { ch.disabled = true; });
      var res = good === answers.length ? 'correct' : (good * 2 >= answers.length && answers.length > 1 ? 'partial' : 'wrong');
      var sol = res === 'correct' ? '' : '<div>Helyesen: ' + c.parts.map(function (p) {
        return p.gap ? '<span class="solution">' + esc(p.gap) + '</span>' : esc(p.t);
      }).join('') + '</div>';
      finishTask(res, sol);
    };
    task.reveal = function () {
      gaps.forEach(function (g, i) {
        g.textContent = answers[i];
        g.classList.remove('empty', 'next', 'wrong', 'correct');
        g.classList.add('helped');
        g.disabled = true;
      });
      chips.forEach(function (ch) { ch.disabled = true; ch.classList.add('used'); });
    };
    refresh();
  };

  // ---- sorrend
  RENDERERS.ordering = function (task, body) {
    var items = sampleKeepOrder(task.data.items, MAX_ORDER);
    var pool = shuffle(items.map(function (t, i) { return { text: t, pos: i }; }));
    var chosen = [];
    body.innerHTML = '<h3>' + esc(task.data.title) + '</h3>' +
      '<div class="match-hint">Kattints az elemekre a helyes sorrendben. A kiválasztott elemre kattintva visszateheted.</div>' +
      '<div class="order-wrap"><div class="order-col"><h4>Elemek</h4><div class="order-list" id="opool"></div></div>' +
      '<div class="order-col"><h4>A te sorrended</h4><div class="order-list" id="ochosen"></div></div></div>';

    function draw(markFn) {
      $('#opool', body).innerHTML = pool.map(function (it, i) {
        return '<button class="oitem" data-p="' + i + '"' + (task.done ? ' disabled' : '') + '>' + esc(it.text) + '</button>';
      }).join('');
      $('#ochosen', body).innerHTML = chosen.map(function (it, i) {
        var cls = markFn ? markFn(it, i) : '';
        return '<button class="oitem ' + cls + '" data-c="' + i + '"' + (task.done ? ' disabled' : '') + '><span class="n">' + (i + 1) + '</span>' + esc(it.text) + '</button>';
      }).join('');
      $all('#opool .oitem', body).forEach(function (b) {
        b.addEventListener('click', function () {
          if (task.done) return;
          chosen.push(pool.splice(+b.getAttribute('data-p'), 1)[0]);
          draw();
        });
      });
      $all('#ochosen .oitem', body).forEach(function (b) {
        b.addEventListener('click', function () {
          if (task.done) return;
          pool.push(chosen.splice(+b.getAttribute('data-c'), 1)[0]);
          draw();
        });
      });
      if (!task.done) {
        setActions('<button class="btn primary" data-action="check"' + (pool.length ? ' disabled' : '') + '>Ellenőrzés</button>');
      }
    }
    task.check = function () {
      var good = 0;
      chosen.forEach(function (it, i) { if (it.pos === i) good++; });
      task.done = true; // rajzolás letiltott állapotban
      draw(function (it, i) { return it.pos === i ? 'correct' : 'wrong'; });
      task.done = false;
      var res = good === items.length ? 'correct' : (good * 2 >= items.length ? 'partial' : 'wrong');
      var sol = res === 'correct' ? '' : '<div>Helyes sorrend:<ol>' + items.map(function (t) { return '<li class="solution">' + esc(t) + '</li>'; }).join('') + '</ol></div>';
      finishTask(res, sol);
    };
    task.reveal = function () {
      chosen = items.map(function (t, i) { return { text: t, pos: i }; });
      pool = [];
      draw(function () { return 'helped'; });
    };
    draw();
  };

  // ---- találós kérdés
  RENDERERS.riddle = function (task, body) {
    var r = task.data;
    var main = r.answers[0];
    var pattern = main.split('').map(function (ch) { return /\s/.test(ch) ? '  ' : (/[-.]/.test(ch) ? ch : '_'); }).join(' ');
    body.innerHTML = '<h3>Mire gondoltam?</h3><div class="riddle">' + esc(r.riddle) + '</div>' +
      '<div class="letters" title="A válasz betűinek száma">' + esc(pattern) + '</div>' +
      '<div class="answer-row"><input id="ranswer" type="text" autocomplete="off" placeholder="Írd be a választ…"></div>';
    var input = $('#ranswer', body);
    var tries = 0;
    setActions('<button class="btn" data-action="giveup">Feladom</button><button class="btn primary" data-action="check">Ellenőrzés</button>');
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); task.check(); } });
    setTimeout(function () { input.focus(); }, 30);

    task.check = function () {
      if (task.done) return;
      var v = norm(input.value);
      if (!v) { input.focus(); return; }
      var ok = r.answers.some(function (a) { return norm(a) === v; });
      if (ok) {
        input.classList.add('correct');
        input.disabled = true;
        finishTask(tries === 0 ? 'correct' : 'partial', '<div>Válasz: <span class="solution">' + esc(main) + '</span></div>');
      } else {
        tries++;
        input.classList.add('wrong');
        setTimeout(function () { input.classList.remove('wrong'); }, 600);
        toast(tries === 1 ? 'Nem talált – próbáld újra!' : 'Még mindig nem… (' + tries + '. próbálkozás)');
        if (tries >= 3) task.giveUp();
      }
    };
    task.giveUp = function () {
      if (task.done) return;
      input.disabled = true;
      input.value = main;
      input.classList.add('wrong');
      finishTask('wrong', '<div>A megoldás: <span class="solution">' + esc(main) + '</span></div>');
    };
    task.reveal = function () {
      input.value = main;
      input.disabled = true;
      input.classList.add('helped');
    };
  };

  // ---------------------------------------------------------------- eredmény
  function renderResult() {
    var g = state.game;
    var n = g.results.length;
    var c = g.results.filter(function (r) { return r.result === 'correct'; }).length;
    var p = g.results.filter(function (r) { return r.result === 'partial'; }).length;
    var h = g.results.filter(function (r) { return r.result === 'helped'; }).length;
    var ratio = n ? (c + p / 2) / n : 0;
    var stars = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.4 ? 1 : 0;
    var msg = ['Gyakorolj még, menni fog! 💪', 'Jó kezdés! 👍', 'Szép munka! 👏', 'Kiváló! Igazi profi vagy! 🏆'][stars];
    var icon = { correct: '✅', partial: '🟡', wrong: '❌', helped: '💡' };
    var html = '<div class="card result"><h1>Kör vége!</h1>' +
      '<div class="stars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < stars ? '' : 'off') + '">⭐</span>'; }).join('') + '</div>' +
      '<p class="lead">' + msg + '</p>' +
      '<div class="result-stats"><div><b>' + g.score + '</b>pont</div><div><b>' + c + '/' + n + '</b>hibátlan</div>' +
      '<div><b>' + p + '</b>részben jó</div><div><b>' + h + '</b>segítséggel</div><div><b>' + Math.round(ratio * 100) + '%</b>eredmény</div></div>' +
      '<div class="result-actions"><button class="btn primary" data-action="again">↻ Új kör ugyanígy</button>' +
      '<button class="btn" data-action="back-setup">Másik témakör / játék</button>' +
      '<button class="btn" data-action="home">Főoldal</button></div>' +
      '<div class="review">' + g.results.map(function (r) {
        return '<div class="review-row"><span class="st">' + icon[r.result] + '</span><span><b>' + TYPES[r.task.type].label + '</b> · ' +
          esc(topicLabel(r.task.topic)) + ' – ' + esc(describe(r.task)) + '</span></div>';
      }).join('') + '</div></div>';
    app.innerHTML = html;
  }

  function describe(task) {
    var d = task.data;
    var s = d.question || d.statement || d.title || d.riddle || d.text || '';
    s = s.replace(/\[|\]/g, '');
    return s.length > 110 ? s.slice(0, 107) + '…' : s;
  }

  // ---------------------------------------------------------------- események
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (a === 'home') { state.game = null; go('home'); }
    else if (a === 'subject') {
      state.subject = findSubject(id);
      state.selected = {};
      state.types = TYPE_ORDER.slice();
      go('setup');
    }
    else if (a === 'toggle') { state.selected[id] = el.checked; renderSetup(); }
    else if (a === 'sel-all') { state.subject.topics.forEach(function (t) { state.selected[t.id] = true; }); renderSetup(); }
    else if (a === 'sel-none') { state.selected = {}; renderSetup(); }
    else if (a === 'sel-series') {
      var ser = el.getAttribute('data-series');
      state.selected = {};
      state.subject.topics.forEach(function (t) { if (t.series === ser) state.selected[t.id] = true; });
      renderSetup();
    }
    else if (a === 'mode') {
      var m = el.getAttribute('data-mode');
      state.types = m === 'mixed' ? TYPE_ORDER.slice() : [m];
      renderSetup();
    }
    else if (a === 'count') { state.count = +el.getAttribute('data-n'); renderSetup(); }
    else if (a === 'start') { startGame(selectedTopics(), state.types, state.count); }
    else if (a === 'study') {
      e.preventDefault();
      state.studyTopic = state.subject.topics.filter(function (t) { return t.id === id; })[0];
      go('study');
    }
    else if (a === 'play-topic') {
      var t = state.subject.topics.filter(function (x) { return x.id === id; })[0];
      state.selected = {}; state.selected[t.id] = true; state.types = TYPE_ORDER.slice();
      startGame([t], TYPE_ORDER, 10);
    }
    else if (a === 'back-setup') { state.game = null; go('setup'); }
    else if (a === 'hint') { useHint(); }
    else if (a === 'check') { if (current().check) current().check(); }
    else if (a === 'giveup') { if (current().giveUp) current().giveUp(); }
    else if (a === 'next') { nextTask(); }
    else if (a === 'quit') {
      if (confirm('Biztosan kilépsz? A kör eredménye elvész.')) { state.game = null; go('setup'); }
    }
    else if (a === 'again') { startGame(state.game.topics, state.game.types, state.game.count); }
    else if (a === 'reset') {
      if (confirm('Törlöd a haladásodat (villanykörték, statisztikák)?')) { store.reset(); render(); toast('Haladás törölve.'); }
    }
  });

  // billentyűk: kvíznél A–D / 1–4, igaz-hamisnál I/H, Enter = tovább
  document.addEventListener('keydown', function (e) {
    if (state.view !== 'game' || e.target.tagName === 'INPUT') return;
    var task = current();
    if (task.done && e.key === 'Enter') { var nb = $('#next-btn'); if (nb) { e.preventDefault(); nb.click(); } return; }
    if (task.done) return;
    var k = e.key.toLowerCase();
    if (task.type === 'quiz') {
      var idx = 'abcdefgh'.indexOf(k);
      if (idx === -1 && /^[1-8]$/.test(k)) idx = +k - 1;
      var b = $all('.opt')[idx];
      if (b) b.click();
    } else if (task.type === 'truefalse') {
      if (k === 'i') $all('.tf')[0].click();
      if (k === 'h') $all('.tf')[1].click();
    }
  });

  render();
})();
