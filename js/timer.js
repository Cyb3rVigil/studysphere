/* ==========================================================
   timer.js  -  Pomodoro focus timer

   Accuracy: the timer never subtracts one second per tick.
   When you press Start we store the exact END TIMESTAMP
   (Date.now() + remaining). Every tick simply asks
   "how long until that timestamp?", so even if the browser
   slows down an inactive tab the countdown stays correct.
   ========================================================== */
(function () {
  const { $, $$, h, fmtMinutes } = App;

  const MODES = {
    focus: { label: 'Focus', setting: 'focus' },
    short: { label: 'Short break', setting: 'shortBreak' },
    long: { label: 'Long break', setting: 'longBreak' }
  };
  const BASE_TITLE = document.title;

  let mode = 'focus';
  let running = false;
  let endTime = 0;      // timestamp (ms) when the running timer ends
  let remainingMs = 0;  // time left while paused / idle
  let tickId = null;
  let audioCtx = null;

  const ring = $('#ringProgress');
  const RADIUS = Number(ring.getAttribute('r'));
  const CIRC = 2 * Math.PI * RADIUS;
  ring.style.strokeDasharray = String(CIRC);

  /* ---------- Helpers ---------- */
  function durationMs() {
    return Store.getSettings()[MODES[mode].setting] * 60000;
  }
  function isDirty() {
    return running || (remainingMs > 0 && remainingMs < durationMs());
  }
  function formatClock(ms) {
    const total = Math.ceil(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  function sessionsToday() {
    return Store.getSessions().filter((s) => s.date === Dates.today());
  }

  /* ---------- Sound + notifications ---------- */
  function ensureAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playSound() {
    if (!Store.getSettings().sound) return;
    try {
      const ctx = ensureAudio();
      if (!ctx) return;
      for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime + i * 0.4;
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.25, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.32);
      }
    } catch (err) {
      console.warn('StudySphere: could not play sound.', err);
    }
  }

  function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      new Notification(title, { body });
    } catch (err) {
      console.warn('StudySphere: notification failed.', err);
    }
  }

  function updateNotifyUI() {
    const btn = $('#notifyBtn');
    const status = $('#notifyStatus');
    if (!('Notification' in window)) {
      btn.disabled = true;
      status.textContent = 'Your browser does not support notifications.';
      return;
    }
    const p = Notification.permission;
    btn.disabled = p === 'granted';
    status.textContent =
      p === 'granted' ? 'Notifications are on.' :
      p === 'denied' ? 'Notifications are blocked. Allow them in your browser site settings.' :
      'Get an alert when a session ends, even from another tab.';
  }

  /* ---------- Rendering ---------- */
  function renderTimer() {
    const total = durationMs();
    const fraction = total ? Math.min(1, remainingMs / total) : 0;
    $('#timeDisplay').textContent = formatClock(remainingMs);
    $('#modeLabel').textContent = MODES[mode].label;
    ring.style.strokeDashoffset = String(CIRC * fraction);
    $('#timerCard').dataset.mode = mode;

    const start = $('#startBtn');
    const label = running ? 'Pause' : remainingMs < total ? 'Resume' : 'Start';
    start.replaceChildren(App.iconEl(running ? 'pause' : 'play', 20), h('span', { text: label }));
    start.setAttribute('aria-label', `${label} timer`);

    $$('.mode-tab').forEach((tab) => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.title = running ? `${formatClock(remainingMs)} - ${MODES[mode].label} | StudySphere` : BASE_TITLE;
  }

  function renderStats() {
    const today = sessionsToday();
    const minutes = today.reduce((sum, s) => sum + s.minutes, 0);
    $('#todaySessions').textContent = String(today.length);
    $('#todayMinutes').textContent = fmtMinutes(minutes);

    const filled = today.length === 0 ? 0 : ((today.length - 1) % 4) + 1;
    $('#cycleDots').replaceChildren(
      ...[0, 1, 2, 3].map((i) => h('span', { class: 'dot' + (i < filled ? ' filled' : '') }))
    );
    $('#cycleNote').textContent =
      today.length === 0 ? 'Complete 4 focus sessions to earn a long break.' :
      `${filled} of 4 sessions before your next long break.`;

    const recent = Store.getSessions()
      .slice()
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
      .slice(0, 6);
    const list = $('#recentSessions');
    if (!recent.length) {
      list.replaceChildren(h('li', { class: 'empty-line', text: 'No focus sessions yet. Start your first one.' }));
    } else {
      list.replaceChildren(
        ...recent.map((s) => {
          const when = new Date(s.completedAt);
          const time = when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
          const day = s.date === Dates.today() ? 'Today' : App.fmtDate(s.date, { day: 'numeric', month: 'short' });
          return h('li', {},
            h('div', {}, h('strong', { text: s.subject }), h('span', { text: `${day}, ${time}` })),
            h('span', { class: 'badge badge-subject', text: fmtMinutes(s.minutes) })
          );
        })
      );
    }
  }

  function renderSubjects() {
    const select = $('#sessionSubject');
    const current = select.value || 'General';
    const subjects = [...new Set(Store.getTasks().map((t) => t.subject))].sort((a, b) => a.localeCompare(b));
    const options = ['General', ...subjects.filter((s) => s !== 'General')];
    select.replaceChildren(...options.map((s) => h('option', { value: s, text: s })));
    select.value = options.includes(current) ? current : 'General';
  }

  /* ---------- Timer controls ---------- */
  function stopTicking() {
    running = false;
    if (tickId) clearInterval(tickId);
    tickId = null;
  }

  function setMode(next) {
    stopTicking();
    mode = next;
    remainingMs = durationMs();
    renderTimer();
  }

  function start() {
    ensureAudio(); // must be created from a click so the browser allows sound later
    if (remainingMs <= 0) remainingMs = durationMs();
    endTime = Date.now() + remainingMs;
    running = true;
    tickId = setInterval(tick, 250);
    renderTimer();
  }

  function pause() {
    remainingMs = Math.max(0, endTime - Date.now());
    stopTicking();
    renderTimer();
  }

  function reset() {
    stopTicking();
    remainingMs = durationMs();
    renderTimer();
    App.toast('Timer reset.');
  }

  function tick() {
    if (!running) return;
    remainingMs = Math.max(0, endTime - Date.now());
    renderTimer();
    if (remainingMs <= 0) complete();
  }

  function complete() {
    stopTicking();
    remainingMs = 0;
    const finished = mode;
    let nextMode = 'focus';

    if (finished === 'focus') {
      const minutes = Store.getSettings().focus;
      Store.addSession({ minutes, subject: $('#sessionSubject').value });
      const count = sessionsToday().length;
      nextMode = count % 4 === 0 ? 'long' : 'short';
      App.toast(`Focus session complete. ${minutes} minutes recorded.`);
      notify('Focus session complete', `Great work! Time for a ${nextMode === 'long' ? 'long' : 'short'} break.`);
    } else {
      App.toast('Break over. Ready for the next focus session?');
      notify('Break is over', 'Ready for the next focus session?');
    }
    playSound();
    setMode(nextMode);
    Achievements.check();
    App.changed();
  }

  /* Catch up immediately when the tab becomes visible again */
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });

  $('#startBtn').addEventListener('click', () => (running ? pause() : start()));
  $('#resetBtn').addEventListener('click', reset);

  $$('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', async () => {
      const next = tab.dataset.mode;
      if (next === mode) return;
      if (isDirty()) {
        const yes = await App.confirmDialog({
          title: 'Switch timer mode?',
          message: 'Your current countdown will be discarded and no session will be recorded.',
          confirmText: 'Switch mode'
        });
        if (!yes) return;
      }
      setMode(next);
    });
  });

  /* ---------- Settings panel ---------- */
  const inputs = { focus: $('#durFocus'), shortBreak: $('#durShort'), longBreak: $('#durLong') };
  const limits = { focus: [1, 180, 'Focus'], shortBreak: [1, 60, 'Short break'], longBreak: [1, 120, 'Long break'] };

  function fillSettings() {
    const s = Store.getSettings();
    Object.keys(inputs).forEach((k) => (inputs[k].value = String(s[k])));
    $('#soundToggle').checked = !!s.sound;
  }

  $('#durationForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const patch = {};
    const err = $('#durError');
    err.textContent = '';
    for (const key of Object.keys(inputs)) {
      const value = Number(inputs[key].value);
      const [min, max, name] = limits[key];
      if (!Number.isInteger(value) || value < min || value > max) {
        err.textContent = `${name} must be a whole number between ${min} and ${max} minutes.`;
        inputs[key].focus();
        return;
      }
      patch[key] = value;
    }
    Store.updateSettings(patch);
    if (!isDirty()) remainingMs = durationMs();
    renderTimer();
    App.toast('Timer durations saved.');
  });

  $('#soundToggle').addEventListener('change', (e) => {
    Store.updateSettings({ sound: e.target.checked });
  });
  $('#testSound').addEventListener('click', () => {
    ensureAudio();
    if (!Store.getSettings().sound) {
      App.toast('Turn on "Play a sound when a session ends" first.', 'error');
      return;
    }
    playSound();
  });
  $('#notifyBtn').addEventListener('click', () => {
    if (!('Notification' in window)) return;
    Notification.requestPermission().then(() => {
      updateNotifyUI();
      if (Notification.permission === 'granted') App.toast('Notifications enabled.');
    });
  });

  /* ---------- Start up ---------- */
  const requested = new URLSearchParams(location.search).get('mode');
  if (requested && MODES[requested]) mode = requested;
  remainingMs = durationMs();
  fillSettings();
  renderSubjects();
  renderTimer();
  renderStats();
  updateNotifyUI();

  document.addEventListener('studysphere:datachanged', () => {
    renderSubjects();
    renderStats();
    fillSettings();
    if (!isDirty()) {
      remainingMs = durationMs();
      renderTimer();
    }
  });
})();
