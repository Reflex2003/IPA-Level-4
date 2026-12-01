// ---------------------------------------------------------------------------
// Batch 4 (items 28-37) — habit suggestions, offline translation, voice
// notes, study timer, money tracker, health log, emergency help, guest
// mode, chat history and the monthly report (print to PDF).
//
// Kept in its own file so it does not disturb app.js. Everything here is
// opt-in or plainly labelled; money and health are typed in by Ian and
// saved in this browser only — IPA is not connected to any bank and gives
// no health advice. Nothing is sent without Ian's tap.
// ---------------------------------------------------------------------------
(function () {
  'use strict';
  if (typeof document === 'undefined' || typeof localStorage === 'undefined') return;

  var $ = function (sel) { return document.querySelector(sel); };

  function load(key, fallback) {
    try { var value = JSON.parse(localStorage.getItem(key)); return value === null || value === undefined ? fallback : value; }
    catch (e) { return fallback; }
  }
  function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full or off — the panel says so */ } }
  function notice(message, kind) {
    if (typeof showNotice === 'function') showNotice(message, kind || 'info');
  }
  function makeEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function timeBucket() {
    var hour = new Date().getHours();
    if (hour < 12) return 'morning';
    if (hour < 17) return 'afternoon';
    if (hour < 21) return 'evening';
    return 'night';
  }

  // Small style block for this batch only: guest-mode hiding and the
  // printable monthly report. No other file is touched.
  var style = document.createElement('style');
  style.textContent = [
    'body.guest-mode #view-memory, body.guest-mode #view-tasks, body.guest-mode #view-missions { display: none !important; }',
    'body.guest-mode [data-view="memory"], body.guest-mode [data-view="tasks"], body.guest-mode [data-view="missions"] { display: none !important; }',
    '#batch4-report { display: none; }',
    '@media print { body * { visibility: hidden; } #batch4-report, #batch4-report * { visibility: visible; }',
    '  #batch4-report { display: block; position: absolute; left: 0; top: 0; width: 100%; padding: 24px; color: #000; background: #fff; } }',
  ].join('\n');
  document.head.appendChild(style);

  // -------------------------------------------------------------------------
  // 29. Offline translation — the same small word list as the Android app.
  // Basic word translation only; words it does not know stay as they are.
  // -------------------------------------------------------------------------
  var DICT_SW_EN = {
    mimi: 'I', wewe: 'you', sisi: 'we', wao: 'they', habari: 'hello', mambo: 'hello',
    asante: 'thank you', karibu: 'welcome', pole: 'sorry', tafadhali: 'please',
    ndiyo: 'yes', hapana: 'no', kweli: 'really', pesa: 'money', kazi: 'work',
    shule: 'school', nyumbani: 'home', rafiki: 'friend', chakula: 'food',
    maji: 'water', simu: 'phone', leo: 'today', kesho: 'tomorrow', jana: 'yesterday',
    sasa: 'now', nini: 'what', wapi: 'where', lini: 'when', nani: 'who',
    kubwa: 'big', ndogo: 'small', nzuri: 'good', mbaya: 'bad', haraka: 'fast',
    polepole: 'slowly', soma: 'read', andika: 'write', sikia: 'listen',
    angalia: 'look', enda: 'go', kuja: 'come', lala: 'sleep', amka: 'wake up',
    kula: 'eat', kunywa: 'drink', penda: 'love', taka: 'want', jua: 'know',
    fanya: 'do', sema: 'say', mtu: 'person', watu: 'people', mwalimu: 'teacher',
    mwanafunzi: 'student', familia: 'family', mama: 'mother', baba: 'father',
    ndugu: 'sibling', dada: 'sister', kaka: 'brother', gari: 'car', basi: 'bus',
    duka: 'shop', soko: 'market', hospitali: 'hospital', mwezi: 'month',
    wiki: 'week', siku: 'day', asubuhi: 'morning', mchana: 'afternoon',
    jioni: 'evening', usiku: 'night', mvua: 'rain', baridi: 'cold', joto: 'hot',
    furaha: 'happiness', amani: 'peace',
  };
  var PHRASES_SW_EN = [
    ['habari yako', 'how are you'], ['habari gani', 'how are you'],
    ['asante sana', 'thank you very much'], ['karibu sana', 'you are very welcome'],
    ['naomba', 'please / I request'], ['nina shida', 'I have a problem'],
    ['nina kazi', 'I have work'], ['naenda shuleni', 'I am going to school'],
    ['sasa hivi', 'right now'], ['kesho asubuhi', 'tomorrow morning'],
    ['kwa heri', 'goodbye'], ['tutaonana', 'see you later'],
    ['samahani', 'excuse me'], ['nisaidie', 'help me'],
    ['bei gani', 'how much does it cost'],
  ];
  function translate(text, swToEn) {
    var input = (text || '').trim();
    if (!input) return { result: '', note: 'Type something first.' };
    var dict = {};
    Object.keys(DICT_SW_EN).forEach(function (key) {
      if (swToEn) dict[key] = DICT_SW_EN[key]; else dict[DICT_SW_EN[key].toLowerCase()] = key;
    });
    var phrases = PHRASES_SW_EN.map(function (pair) {
      return swToEn ? pair : [pair[1].toLowerCase(), pair[0]];
    });
    var worked = input.toLowerCase();
    phrases.forEach(function (pair) { worked = worked.split(pair[0]).join(pair[1]); });
    var words = worked.split(/\s+/);
    var known = 0;
    var out = words.map(function (word) {
      var clean = word.replace(/^[^a-z']+|[^a-z']+$/g, '');
      var hit = dict[clean];
      if (hit) known++;
      return hit || word;
    }).join(' ');
    var note = known === words.length
      ? 'Basic offline translation — every word is in IPA\u2019s small word list.'
      : 'Basic offline translation — ' + known + ' of ' + words.length + ' words are in IPA\u2019s small word list. Words it does not know are left as they are.';
    return { result: out, note: note };
  }

  function formatRemaining(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var minutes = Math.floor(total / 60);
    var seconds = total % 60;
    return (minutes < 10 ? '0' : '') + minutes + ':' + (seconds < 10 ? '0' : '') + seconds;
  }

  // -------------------------------------------------------------------------
  // Panels added to the Settings view: Money, Health, Translate, Emergency,
  // Guest mode and the Monthly report. Settings is the one place for
  // everything on the web, like on the phone.
  // -------------------------------------------------------------------------
  function settingsPanel(eyebrow, title, hint) {
    var section = makeEl('section', 'panel');
    var heading = makeEl('div', 'panel-heading');
    var headText = makeEl('div');
    headText.append(makeEl('p', 'eyebrow', eyebrow), makeEl('h2', '', title));
    heading.append(headText);
    section.append(heading);
    if (hint) section.append(makeEl('p', 'muted', hint));
    var settingsView = $('#view-settings');
    if (settingsView) settingsView.append(section);
    return section;
  }
  function rowButton(label, onClick, primary) {
    var button = makeEl('button', 'button ' + (primary ? 'button--primary' : 'button--quiet'), label);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }

  function buildMoneyPanel() {
    var panel = settingsPanel('MY LIFE', 'Money', 'Typed in by you — IPA is not connected to any bank.');
    var totals = makeEl('p', 'form-note', '');
    var list = makeEl('div', 'record-list');
    var amount = makeEl('input', 'search-input');
    amount.placeholder = 'Amount, e.g. 500';
    amount.inputMode = 'numeric';
    var label = makeEl('input', 'search-input');
    label.placeholder = 'What was it? e.g. Fiverr';
    function render() {
      var entries = load('ipa-money', []);
      var inTotal = 0, outTotal = 0;
      entries.forEach(function (e) { if (e.amount >= 0) inTotal += e.amount; else outTotal += -e.amount; });
      totals.textContent = 'Money in: ' + inTotal + '  ·  Money out: ' + outTotal + '  ·  Left: ' + (inTotal - outTotal) + '  ·  ' + entries.length + ' entries.';
      list.replaceChildren();
      if (!entries.length) { list.textContent = 'No money entries yet.'; return; }
      entries.slice(0, 10).forEach(function (entry, index) {
        var row = makeEl('div', 'record-card', (entry.amount >= 0 ? '+ ' : '− ') + Math.abs(entry.amount) + ' — ' + entry.label);
        var del = makeEl('button', 'text-button text-button--danger', 'Delete');
        del.type = 'button';
        del.addEventListener('click', function () {
          var next = load('ipa-money', []);
          next.splice(index, 1);
          save('ipa-money', next);
          render();
        });
        row.append(del);
        list.append(row);
      });
    }
    function add(inOut) {
      var value = Number(String(amount.value).replace(/,/g, '').trim());
      if (!amount.value.trim() || !label.value.trim()) { notice('Type the amount and what it was first.', 'error'); return; }
      if (!value || value <= 0) { notice('The amount must be a number more than zero, e.g. 500.', 'error'); return; }
      var entries = load('ipa-money', []);
      entries.unshift({ label: label.value.trim(), amount: inOut ? value : -value, at: new Date().toISOString() });
      save('ipa-money', entries);
      amount.value = ''; label.value = '';
      render();
    }
    var buttons = makeEl('div', 'button-row');
    buttons.append(rowButton('Money in', function () { add(true); }, true), rowButton('Money out', function () { add(false); }));
    panel.append(totals, amount, label, buttons, list);
    render();
  }

  function buildHealthPanel() {
    var panel = settingsPanel('MY LIFE', 'Health', 'Typed in by you. IPA does not give health advice.');
    var summary = makeEl('p', 'form-note', '');
    var list = makeEl('div', 'record-list');
    var type = makeEl('select', 'search-input');
    ['Sleep (hours)', 'Water (glasses)', 'Exercise (minutes)'].forEach(function (option) {
      var opt = makeEl('option', '', option);
      opt.value = option.split(' ')[0];
      type.append(opt);
    });
    var value = makeEl('input', 'search-input');
    value.placeholder = 'How much? e.g. 7';
    value.inputMode = 'numeric';
    function render() {
      var entries = load('ipa-health', []);
      var sleep = 'not logged yet', exercise = 'not logged yet', water = 0;
      entries.forEach(function (e) {
        if (e.type === 'Sleep') sleep = e.value + ' hours';
        else if (e.type === 'Exercise') exercise = e.value + ' minutes';
        else if (e.type === 'Water') water += Number(e.value) || 0;
      });
      summary.textContent = 'Latest sleep: ' + sleep + '  ·  Water logged: ' + water + ' glasses  ·  Latest exercise: ' + exercise;
      list.replaceChildren();
      if (!entries.length) { list.textContent = 'No health entries yet.'; return; }
      entries.slice(0, 10).forEach(function (entry, index) {
        var row = makeEl('div', 'record-card', entry.type + ' — ' + entry.value);
        var del = makeEl('button', 'text-button text-button--danger', 'Delete');
        del.type = 'button';
        del.addEventListener('click', function () {
          var next = load('ipa-health', []);
          next.splice(index, 1);
          save('ipa-health', next);
          render();
        });
        row.append(del);
        list.append(row);
      });
    }
    var saveButton = rowButton('Save health note', function () {
      if (!value.value.trim()) { notice('Type the number first.', 'error'); return; }
      var entries = load('ipa-health', []);
      entries.unshift({ type: type.value, value: value.value.trim(), at: new Date().toISOString() });
      save('ipa-health', entries);
      value.value = '';
      render();
    }, true);
    panel.append(summary, type, value, saveButton, list);
    render();
  }

  function buildTranslatePanel() {
    var panel = settingsPanel('MY LIFE', 'Translate (offline, basic)', 'Basic word translation from a small list built into IPA. It works without internet, but it is not full AI translation.');
    var input = makeEl('input', 'search-input');
    input.placeholder = 'Type words to translate';
    var swToEn = true;
    var direction = rowButton('Swahili → English', function () {
      swToEn = !swToEn;
      direction.textContent = swToEn ? 'Swahili → English' : 'English → Swahili';
    });
    var result = makeEl('p', 'form-note', '');
    var go = rowButton('Translate', function () {
      if (!input.value.trim()) { notice('Type something first.', 'error'); return; }
      var done = translate(input.value, swToEn);
      result.textContent = done.result + ' — ' + done.note;
    }, true);
    panel.append(input, direction, go, result);
  }

  function buildEmergencyPanel() {
    var panel = settingsPanel('SAFETY', 'Emergency contact', 'Pick someone you trust. The button only opens a message for you to send, or the dialer to call — IPA never sends anything by itself.');
    var saved = load('ipa-emergency', {});
    var name = makeEl('input', 'search-input');
    name.placeholder = 'Name, e.g. Mum';
    name.value = saved.name || '';
    var phone = makeEl('input', 'search-input');
    phone.placeholder = 'Phone number, e.g. +2547...';
    phone.value = saved.phone || '';
    phone.inputMode = 'tel';
    var saveButton = rowButton('Save emergency contact', function () {
      if (!phone.value.trim()) { notice('Type the phone number first.', 'error'); return; }
      save('ipa-emergency', { name: name.value.trim(), phone: phone.value.trim() });
      notice('Emergency contact saved.');
    }, true);
    var helpButton = rowButton('I need help', function () {
      var contact = load('ipa-emergency', {});
      if (!contact.phone) { notice('No emergency contact yet. Save one first.', 'error'); return; }
      var who = contact.name || contact.phone;
      if (!window.confirm('Contact ' + who + '? IPA opens your messaging app — you send the message. IPA never sends anything by itself.')) return;
      var text = encodeURIComponent('This is Ian. I need help. Please call me as soon as you can.');
      window.location.href = 'sms:' + encodeURIComponent(contact.phone) + '?&body=' + text;
    });
    panel.append(name, phone, saveButton, helpButton);
  }

  function applyGuestMode() {
    var on = load('ipa-guest-mode', false);
    document.body.classList.toggle('guest-mode', on);
    var toggle = $('#guest-mode-toggle');
    if (toggle) toggle.textContent = on ? 'Guest mode: On · Turn off' : 'Guest mode: Off · Turn on';
    if (on) {
      var active = document.querySelector('.view.active');
      if (active && ['view-memory', 'view-tasks', 'view-missions'].includes(active.id)) {
        var home = document.querySelector('[data-view="dashboard"]');
        if (home) home.click();
      }
    }
  }

  function buildGuestPanel() {
    var panel = settingsPanel('SAFETY', 'Guest mode', 'Hides Memory, Tasks and Missions from anyone else holding this laptop. It hides things — it does not lock anything.');
    var toggle = rowButton('Guest mode: Off · Turn on', function () {
      var on = load('ipa-guest-mode', false);
      if (on) {
        var code = window.prompt('Type the 4-digit Guest mode code to turn it off:');
        if (code === null) return;
        if (code === load('ipa-guest-code', '')) {
          save('ipa-guest-mode', false);
          applyGuestMode();
          notice('Guest mode is off.');
        } else notice('That code is not right.', 'error');
        return;
      }
      if (!load('ipa-guest-code', '')) {
        var next = window.prompt('Set a 4-digit code. You need it to turn Guest mode off again:');
        if (next === null) return;
        if (!/^\d{4}$/.test(next)) { notice('The code must be 4 digits.', 'error'); return; }
        save('ipa-guest-code', next);
      }
      save('ipa-guest-mode', true);
      applyGuestMode();
      notice('Guest mode is on.');
    });
    toggle.id = 'guest-mode-toggle';
    panel.append(toggle);
  }

  function buildReportPanel() {
    var panel = settingsPanel('MY LIFE', 'Monthly report (PDF)', 'Memories, tasks, money and health as one simple report. It opens the print dialog — choose “Save as PDF” there.');
    var button = rowButton('Print monthly report', async function () {
      var report = $('#batch4-report');
      if (!report) {
        report = makeEl('section', '');
        report.id = 'batch4-report';
        document.body.append(report);
      }
      var month = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      var lines = ['IPA — Monthly report', month, ''];
      try {
        if (typeof api === 'function') {
          var memory = await api('/api/memory');
          lines.push('Memories (' + (memory.entries || []).length + '):');
          (memory.entries || []).slice(0, 50).forEach(function (e) { lines.push('· ' + e.key + ' — ' + String(e.value || '').slice(0, 120)); });
          var tasks = await api('/api/tasks');
          lines.push('', 'Tasks (' + (tasks.tasks || []).length + '):');
          (tasks.tasks || []).slice(0, 50).forEach(function (t) { lines.push('· ' + t.title + ' — ' + t.status); });
        }
      } catch (e) { lines.push('(Could not read memories and tasks from the laptop just now.)'); }
      var money = load('ipa-money', []);
      var inTotal = 0, outTotal = 0;
      money.forEach(function (e) { if (e.amount >= 0) inTotal += e.amount; else outTotal += -e.amount; });
      lines.push('', 'Money — in: ' + inTotal + ' · out: ' + outTotal + ' · left: ' + (inTotal - outTotal));
      money.slice(0, 20).forEach(function (e) { lines.push('· ' + (e.amount >= 0 ? '+' : '−') + Math.abs(e.amount) + ' — ' + e.label); });
      var health = load('ipa-health', []);
      lines.push('', 'Health:');
      health.slice(0, 20).forEach(function (e) { lines.push('· ' + e.type + ' — ' + e.value); });
      if (!health.length) lines.push('· Nothing logged.');
      report.replaceChildren();
      lines.forEach(function (line, index) {
        report.append(index === 0 ? makeEl('h2', '', line) : makeEl('p', '', line));
      });
      window.print();
    }, true);
    panel.append(button);
  }

  // -------------------------------------------------------------------------
  // 31. Study timer on the dashboard: 25 minutes of study, 5 of rest,
  // 15 of study. When the time is done, IPA shows a notice and, if the
  // browser allows it, a notification.
  // -------------------------------------------------------------------------
  function buildTimerPanel() {
    var briefing = $('.briefing-panel');
    if (!briefing) return;
    var panel = makeEl('section', 'panel');
    var heading = makeEl('div', 'panel-heading');
    var headText = makeEl('div');
    headText.append(makeEl('p', 'eyebrow', 'STUDY TIMER'), makeEl('h2', '', 'Study timer'));
    heading.append(headText);
    panel.append(heading);
    var display = makeEl('p', 'form-note', 'No timer running.');
    var timerId = null;
    function start(minutes) {
      if (timerId) window.clearInterval(timerId);
      var end = Date.now() + minutes * 60 * 1000;
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        try { Notification.requestPermission().catch(function () { /* ignored */ }); } catch (e) { /* ignored */ }
      }
      display.textContent = 'Time left: ' + formatRemaining(end - Date.now());
      timerId = window.setInterval(function () {
        var left = end - Date.now();
        if (left <= 0) {
          window.clearInterval(timerId);
          timerId = null;
          display.textContent = 'Time is done.';
          notice('Study time is done — take a break.');
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try { new Notification('IPA — study time is done', { body: 'Take a break.' }); } catch (e) { /* ignored */ }
          }
          return;
        }
        display.textContent = 'Time left: ' + formatRemaining(left);
      }, 1000);
    }
    var buttons = makeEl('div', 'button-row');
    buttons.append(
      rowButton('25 min study', function () { start(25); }, true),
      rowButton('5 min rest', function () { start(5); }),
      rowButton('15 min study', function () { start(15); }),
      rowButton('Stop', function () {
        if (timerId) window.clearInterval(timerId);
        timerId = null;
        display.textContent = 'Timer stopped.';
      })
    );
    panel.append(display, buttons);
    briefing.after(panel);
  }

  // -------------------------------------------------------------------------
  // 28. Habit suggestion: which model Ian uses at which time of day.
  // Counted when a chat is sent, once a day per model. A suggestion only —
  // IPA never switches models by itself.
  // -------------------------------------------------------------------------
  function logModelUse() {
    var badge = $('#model-chat-badge');
    var label = badge ? badge.textContent.trim() : '';
    if (!label || /checking/i.test(label)) return;
    var today = new Date().toISOString().slice(0, 10);
    var log = load('ipa-model-habits', {});
    var key = timeBucket() + '|' + label;
    var lastKey = 'last|' + label;
    if (log[lastKey] === today) return;
    log[lastKey] = today;
    log[key] = (log[key] || 0) + 1;
    save('ipa-model-habits', log);
  }
  function renderHabitSuggestion() {
    var root = $('#dashboard-suggestions');
    if (!root) return;
    var badge = $('#model-chat-badge');
    var current = badge ? badge.textContent.trim() : '';
    var log = load('ipa-model-habits', {});
    var bucket = timeBucket();
    var best = null, bestCount = 0;
    Object.keys(log).forEach(function (key) {
      var parts = key.split('|');
      if (parts.length !== 2 || parts[0] !== bucket || key.indexOf('last|') === 0) return;
      if (log[key] > bestCount) { bestCount = log[key]; best = parts[1]; }
    });
    var old = $('#batch4-habit-suggestion');
    if (old) old.remove();
    if (!best || bestCount < 2 || best === current) return;
    var row = makeEl('div', 'record-card');
    row.id = 'batch4-habit-suggestion';
    row.append(makeEl('strong', '', 'Often used now: ' + best + ' — you often use it at this time of day.'));
    var go = rowButton('See models', function () {
      var nav = document.querySelector('[data-view="models"]');
      if (nav) nav.click();
    });
    row.append(go);
    root.prepend(row);
  }

  // -------------------------------------------------------------------------
  // 30. Voice notes: speak a note, IPA writes it into Memory. Uses the
  // browser's speech recognition when it has one — otherwise it says so.
  // 36. Chat history: the chat is saved in this browser so Ian can come
  // back and continue where he left off. Clearing the session clears it.
  // -------------------------------------------------------------------------
  function buildVoiceNoteButton() {
    var form = $('#chat-form');
    if (!form) return;
    var button = rowButton('Record a voice note', function () {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { notice('Voice notes need a browser with speech recognition — this one does not have it. Type the note instead.', 'error'); return; }
      var recognition = new SR();
      recognition.lang = 'en-KE';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = async function (event) {
        var text = event.results && event.results[0] && event.results[0][0] ? event.results[0][0].transcript : '';
        if (!text) { notice('IPA did not hear anything.', 'error'); return; }
        try {
          if (typeof api !== 'function') throw new Error('Memory is not available right now.');
          await api('/api/memory', { method: 'POST', body: { category: 'fact', key: 'Voice note', value: text } });
          notice('Voice note saved to Memory.');
        } catch (e) { notice(e.message || 'The voice note could not be saved.', 'error'); }
      };
      recognition.onerror = function () { notice('IPA did not hear anything. Try again, or type instead.', 'error'); };
      try { recognition.start(); notice('Listening — speak your note.'); } catch (e) { notice('Speech recognition could not start.', 'error'); }
    });
    form.after(button);
  }

  function restoreChatHistory() {
    var messages = $('#chat-messages');
    if (!messages) return;
    var history = load('ipa-chat-history', []);
    history.forEach(function (entry) {
      var bubble = makeEl('div', 'chat-bubble' + (entry.who === 'IPA' ? ' chat-bubble--ipa' : ''));
      bubble.textContent = entry.text;
      messages.append(bubble);
    });
  }
  function recordChat(who, text) {
    if (!text) return;
    var history = load('ipa-chat-history', []);
    history.push({ who: who, text: text });
    save('ipa-chat-history', history.slice(-100));
  }

  function init() {
    applyGuestMode();
    buildMoneyPanel();
    buildHealthPanel();
    buildTranslatePanel();
    buildEmergencyPanel();
    buildGuestPanel();
    buildReportPanel();
    buildTimerPanel();
    buildVoiceNoteButton();
    restoreChatHistory();
    renderHabitSuggestion();
    var form = $('#chat-form');
    if (form) {
      form.addEventListener('submit', function () {
        var input = $('#chat-input');
        if (input && input.value.trim()) recordChat('You', input.value.trim());
        logModelUse();
        window.setTimeout(renderHabitSuggestion, 500);
      });
    }
    window.addEventListener('ipa-chat-reply', function (event) {
      if (event.detail && event.detail.text) recordChat('IPA', event.detail.text);
    });
    var clear = $('#clear-chat');
    if (clear) {
      clear.addEventListener('click', function () {
        save('ipa-chat-history', []);
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
