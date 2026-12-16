/*
 * Tananyag-feldolgozó: a tananyag/*.md fájlok szövegét (window.TANANYAG_MD)
 * játékadatokká alakítja. A formátum leírása: tananyag/README.md
 */
(function () {
  'use strict';

  var SECTION_KEYS = {
    'osszefoglalo': 'summary',
    'kviz': 'quiz',
    'igaz-hamis': 'truefalse',
    'igaz hamis': 'truefalse',
    'parositas': 'matching',
    'kiegeszites': 'cloze',
    'sorrend': 'ordering',
    'talalos': 'riddle'
  };

  function plain(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  }

  function parseFrontMatter(text) {
    var meta = {};
    var body = text;
    if (text.indexOf('---') === 0) {
      var end = text.indexOf('\n---', 3);
      if (end > -1) {
        text.slice(3, end).split('\n').forEach(function (line) {
          var i = line.indexOf(':');
          if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
        });
        body = text.slice(end + 4);
      }
    }
    return { meta: meta, body: body };
  }

  function splitSections(body) {
    var sections = {};
    var current = null;
    body.split('\n').forEach(function (raw) {
      var line = raw.replace(/\s+$/, '');
      var m = /^##\s+(.+)$/.exec(line);
      if (m && line.indexOf('###') !== 0) {
        var key = SECTION_KEYS[plain(m[1])];
        current = key || null;
        if (current && !sections[current]) sections[current] = [];
        return;
      }
      if (current) sections[current].push(line);
    });
    return sections;
  }

  function parseSummary(lines) {
    return lines.map(function (l) { return l.trim(); })
      .filter(function (l) { return l; })
      .map(function (l) { return l.replace(/^[-*]\s+/, ''); });
  }

  function parseQuiz(lines) {
    var out = [];
    var q = null;
    lines.forEach(function (raw) {
      var l = raw.trim();
      if (!l) return;
      if (l.indexOf('? ') === 0) {
        q = { question: l.slice(2).trim(), options: [], explanation: '' };
        out.push(q);
      } else if (q && l.indexOf('+ ') === 0) {
        q.options.push({ text: l.slice(2).trim(), correct: true });
      } else if (q && l.indexOf('- ') === 0) {
        q.options.push({ text: l.slice(2).trim(), correct: false });
      } else if (q && l.indexOf('> ') === 0) {
        q.explanation = l.slice(2).trim();
      }
    });
    return out.filter(function (x) {
      return x.options.length >= 2 && x.options.some(function (o) { return o.correct; });
    });
  }

  function parseTrueFalse(lines) {
    var out = [];
    lines.forEach(function (raw) {
      var m = /^\s*([IH])\s*\|\s*(.+)$/.exec(raw);
      if (!m) return;
      var parts = m[2].split('|');
      out.push({
        answer: m[1] === 'I',
        statement: parts[0].trim(),
        correction: parts.slice(1).join('|').trim()
      });
    });
    return out;
  }

  function parseMatching(lines) {
    var out = [];
    var set = null;
    lines.forEach(function (raw) {
      var l = raw.trim();
      if (!l) return;
      if (l.indexOf('### ') === 0) {
        set = { title: l.slice(4).trim(), pairs: [] };
        out.push(set);
      } else if (l.indexOf('- ') === 0 && l.indexOf('::') > -1) {
        if (!set) { set = { title: 'Párosítsd össze!', pairs: [] }; out.push(set); }
        var i = l.indexOf('::');
        set.pairs.push({ left: l.slice(2, i).trim(), right: l.slice(i + 2).trim() });
      }
    });
    return out.filter(function (s) { return s.pairs.length >= 2; });
  }

  function parseCloze(lines) {
    var out = [];
    lines.forEach(function (raw) {
      var l = raw.trim();
      if (l.indexOf('- ') !== 0 || l.indexOf('[') === -1) return;
      var text = l.slice(2).trim();
      var parts = [];
      var re = /\[([^\]]+)\]/g;
      var last = 0;
      var m;
      while ((m = re.exec(text))) {
        if (m.index > last) parts.push({ t: text.slice(last, m.index) });
        parts.push({ gap: m[1].trim() });
        last = re.lastIndex;
      }
      if (last < text.length) parts.push({ t: text.slice(last) });
      out.push({ text: text, parts: parts });
    });
    return out;
  }

  function parseOrdering(lines) {
    var out = [];
    var set = null;
    lines.forEach(function (raw) {
      var l = raw.trim();
      if (!l) return;
      if (l.indexOf('### ') === 0) {
        set = { title: l.slice(4).trim(), items: [] };
        out.push(set);
        return;
      }
      var m = /^\d+[.)]\s+(.+)$/.exec(l);
      if (m) {
        if (!set) { set = { title: 'Állítsd helyes sorrendbe!', items: [] }; out.push(set); }
        set.items.push(m[1].trim());
      }
    });
    return out.filter(function (s) { return s.items.length >= 3; });
  }

  function parseRiddles(lines) {
    var out = [];
    var r = null;
    lines.forEach(function (raw) {
      var l = raw.trim();
      if (!l) return;
      if (l.indexOf('? ') === 0) {
        r = { riddle: l.slice(2).trim(), answers: [] };
        out.push(r);
      } else if (r && l.indexOf('= ') === 0) {
        r.answers = l.slice(2).split('|').map(function (a) { return a.trim(); }).filter(Boolean);
      }
    });
    return out.filter(function (x) { return x.answers.length; });
  }

  function parseFile(file) {
    var text = file.text.replace(/\r\n?/g, '\n').replace(/^﻿/, '');
    var fm = parseFrontMatter(text);
    var s = splitSections(fm.body);
    var meta = fm.meta;
    return {
      path: file.path,
      subject: meta.tantargy || 'egyeb',
      subjectName: meta.tantargy_nev || meta.tantargy || 'Egyéb',
      number: parseInt(meta.tetel, 10) || 0,
      series: (meta.tetelsor || '').trim(),
      title: meta.cim || file.path,
      source: meta.forras || '',
      summary: parseSummary(s.summary || []),
      quiz: parseQuiz(s.quiz || []),
      truefalse: parseTrueFalse(s.truefalse || []),
      matching: parseMatching(s.matching || []),
      cloze: parseCloze(s.cloze || []),
      ordering: parseOrdering(s.ordering || []),
      riddle: parseRiddles(s.riddle || [])
    };
  }

  /** Tantárgyak listája, mindegyikben a témakörök (tételek) sorszám szerint. */
  function buildLibrary(files) {
    var subjects = {};
    var order = [];
    (files || []).forEach(function (f) {
      var t;
      try { t = parseFile(f); } catch (e) { console.error('Hibás tananyagfájl:', f.path, e); return; }
      if (!subjects[t.subject]) {
        subjects[t.subject] = { id: t.subject, name: t.subjectName, topics: [] };
        order.push(t.subject);
      }
      t.id = t.subject + ':' + t.series + t.number + ':' + t.path;
      subjects[t.subject].topics.push(t);
    });
    order.forEach(function (k) {
      subjects[k].topics.sort(function (a, b) { return a.series.localeCompare(b.series) || a.number - b.number; });
    });
    return order.map(function (k) { return subjects[k]; });
  }

  window.LbdParser = { buildLibrary: buildLibrary, parseFile: parseFile };
})();
