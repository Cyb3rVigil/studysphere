/* ==========================================================
   app.js  -  Shared app shell used by every page
   - builds the sidebar + top bar, theme toggle, mobile menu
   - toast notifications, modal + confirm dialogs
   - settings dialog (daily goal, export, clear data)
   - small helpers: h() safe DOM builder, formatters
   ========================================================== */
const App = (function () {
  const ROOT = document.body.dataset.root || ''; // '' on index.html, '../' inside /pages
  const PAGE = document.body.dataset.page || '';

  /* ---------- Icons (static, trusted SVG paths) ---------- */
  const ICON_PATHS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    planner: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
    focus: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    achievements: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14.5 7 22l5-3 5 3-1.5-7.5"/>',
    settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    flame: '<path d="M12 22c4 0 7-3 7-7 0-3-2-5-3-7-1 2-2 3-3 3 0-3-1-6-4-8 0 4-4 6-4 12 0 4 3 7 7 7z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V22h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    play: '<path d="M6 4l14 8-14 8z"/>',
    pause: '<path d="M7 4v16M17 4v16"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    flag: '<path d="M5 22V4M5 4h13l-2 4 2 4H5"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
    star: '<path d="m12 2 3 6.9 7.5.7-5.7 5 1.7 7.4L12 18l-6.5 4 1.7-7.4-5.7-5L9 8.9z"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>'
  };

  function icon(name, size) {
    const s = size || 20;
    return `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
  }
  function iconEl(name, size) {
    const span = document.createElement('span');
    span.className = 'icon-wrap';
    span.innerHTML = icon(name, size); // static trusted markup only
    return span;
  }

  /* ---------- DOM helpers ---------- */
  function $(sel, scope) {
    return (scope || document).querySelector(sel);
  }
  function $$(sel, scope) {
    return Array.from((scope || document).querySelectorAll(sel));
  }

  /* h('div', {class:'x', text:'hi', onclick: fn}, child1, child2)
     Uses textContent / text nodes only, so user input is never parsed as HTML. */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    const add = (c) => {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else if (c instanceof Node) el.appendChild(c);
      else el.appendChild(document.createTextNode(String(c)));
    };
    children.forEach(add);
    return el;
  }

  /* ---------- Formatters ---------- */
  function fmtMinutes(m) {
    m = Math.round(m || 0);
    if (m < 60) return `${m}m`;
    const hrs = Math.floor(m / 60);
    const rest = m % 60;
    return rest ? `${hrs}h ${rest}m` : `${hrs}h`;
  }
  function fmtDate(key, opts) {
    return Dates.parse(key).toLocaleDateString(undefined, opts || { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function fmtTime(hhmm) {
    const [hr, mn] = hhmm.split(':').map(Number);
    const ampm = hr >= 12 ? 'PM' : 'AM';
    return `${hr % 12 || 12}:${String(mn).padStart(2, '0')} ${ampm}`;
  }
  function greeting() {
    const hr = new Date().getHours();
    if (hr < 5) return 'Still up';
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    if (hr < 21) return 'Good evening';
    return 'Good night';
  }

  /* ---------- Links between pages ---------- */
  const NAV = [
    { id: 'dashboard', label: 'Dashboard', file: 'index.html' },
    { id: 'planner', label: 'Study Planner', file: 'planner.html' },
    { id: 'focus', label: 'Focus Timer', file: 'focus.html' },
    { id: 'progress', label: 'Progress', file: 'progress.html' },
    { id: 'achievements', label: 'Achievements', file: 'achievements.html' }
  ];
  function link(id) {
    const n = NAV.find((x) => x.id === id);
    if (id === 'dashboard') return ROOT + 'index.html';
    return (ROOT === '' ? 'pages/' : '') + n.file;
  }

  /* ---------- Toasts ---------- */
  function toast(message, type) {
    const kind = type || 'success';
    let box = $('#toasts');
    if (!box) {
      box = h('div', { id: 'toasts', class: 'toast-container', 'aria-live': 'polite' });
      document.body.appendChild(box);
    }
    const t = h(
      'div',
      { class: `toast toast-${kind}`, role: kind === 'error' ? 'alert' : 'status' },
      iconEl(kind === 'error' ? 'alert' : 'check', 18),
      h('span', { text: message })
    );
    box.appendChild(t);
    setTimeout(() => {
      t.classList.add('hide');
      setTimeout(() => t.remove(), 300);
    }, 3800);
  }

  /* ---------- Modal + confirm ---------- */
  function openModal(title, bodyNode, footerNodes, onClose) {
    const previous = document.activeElement;
    const backdrop = h('div', { class: 'modal-backdrop' });
    const closeBtn = h('button', { class: 'btn-icon', type: 'button', 'aria-label': 'Close dialog', onclick: close }, iconEl('x', 18));
    const modal = h(
      'div',
      { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' }, h('h2', { text: title }), closeBtn),
      h('div', { class: 'modal-body' }, bodyNode),
      footerNodes && footerNodes.length ? h('div', { class: 'modal-foot' }, footerNodes) : null
    );
    backdrop.appendChild(modal);
    function onKey(e) {
      if (e.key === 'Escape') close();
    }
    function close() {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      document.body.classList.remove('modal-open');
      if (previous && previous.focus) previous.focus();
      if (onClose) onClose();
    }
    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) close();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);
    document.body.classList.add('modal-open');
    const first = modal.querySelector('input, select, .modal-foot .btn');
    if (first) first.focus();
    return { close, el: modal };
  }

  function confirmDialog(opts) {
    return new Promise((resolve) => {
      let result = false;
      const cancel = h('button', { class: 'btn btn-ghost', type: 'button', text: opts.cancelText || 'Cancel', onclick: () => modal.close() });
      const ok = h('button', {
        class: `btn ${opts.danger === false ? 'btn-primary' : 'btn-danger'}`,
        type: 'button',
        text: opts.confirmText || 'Confirm',
        onclick: () => {
          result = true;
          modal.close();
        }
      });
      const modal = openModal(opts.title, h('p', { class: 'modal-text', text: opts.message }), [cancel, ok], () => resolve(result));
    });
  }

  /* ---------- Download helper ---------- */
  function download(filename, text, mime) {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = h('a', { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------- Data-changed event: pages listen and re-render ---------- */
  function changed() {
    document.dispatchEvent(new CustomEvent('studysphere:datachanged'));
  }

  /* ---------- Settings dialog ---------- */
  function openSettings() {
    const s = Store.getSettings();
    const name = h('input', { type: 'text', id: 'set-name', maxlength: '30', value: s.name });
    const goal = h('input', { type: 'number', id: 'set-goal', min: '15', max: '720', step: '5', value: String(s.dailyGoal) });
    const sound = h('input', { type: 'checkbox', id: 'set-sound' });
    sound.checked = !!s.sound;
    const error = h('p', { class: 'field-error', role: 'alert' });

    const body = h(
      'div',
      { class: 'settings-form' },
      h('div', { class: 'field' }, h('label', { for: 'set-name', text: 'Your name' }), name),
      h(
        'div',
        { class: 'field' },
        h('label', { for: 'set-goal', text: 'Daily study goal (minutes)' }),
        goal,
        h('p', { class: 'hint', text: 'Choose a number between 15 and 720. Your goal ring and the Goal Getter badge use it.' })
      ),
      h('label', { class: 'check-row', for: 'set-sound' }, sound, h('span', { text: 'Play a sound when a timer ends' })),
      error,
      h(
        'div',
        { class: 'settings-data' },
        h('h3', { text: 'Your data' }),
        h('p', { class: 'hint', text: 'Everything is stored in this browser only. Export a copy before clearing it.' }),
        h(
          'div',
          { class: 'btn-row' },
          h('button', {
            class: 'btn btn-ghost btn-sm', type: 'button',
            onclick: () => {
              download(`studysphere-${Dates.today()}.json`, Store.exportJSON(), 'application/json');
              toast('Exported your data as JSON.');
            }
          }, iconEl('download', 16), ' Export JSON'),
          h('button', {
            class: 'btn btn-ghost btn-sm', type: 'button',
            onclick: () => {
              download(`studysphere-${Dates.today()}.csv`, Store.exportCSV(), 'text/csv');
              toast('Exported your study records as CSV.');
            }
          }, iconEl('download', 16), ' Export CSV'),
          h('button', {
            class: 'btn btn-danger-ghost btn-sm', type: 'button',
            onclick: async () => {
              const yes = await confirmDialog({
                title: 'Clear all data?',
                message: 'This permanently deletes every task, focus session and achievement, including the sample data. This cannot be undone.',
                confirmText: 'Clear all data'
              });
              if (!yes) return;
              Store.clearAll();
              toast('All data cleared.');
              setTimeout(() => location.reload(), 600);
            }
          }, iconEl('trash', 16), ' Clear all data')
        )
      )
    );

    const cancel = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancel', onclick: () => modal.close() });
    const save = h('button', {
      class: 'btn btn-primary', type: 'button', text: 'Save settings',
      onclick: () => {
        const goalValue = Number(goal.value);
        if (!Number.isInteger(goalValue) || goalValue < 15 || goalValue > 720) {
          error.textContent = 'Daily goal must be a whole number between 15 and 720 minutes.';
          goal.focus();
          return;
        }
        Store.updateSettings({ name: name.value.trim() || 'Student', dailyGoal: goalValue, sound: sound.checked });
        modal.close();
        toast('Settings saved.');
        changed();
        if (typeof Achievements !== 'undefined') Achievements.check();
      }
    });
    const modal = openModal('Settings', body, [cancel, save]);
  }

  /* ---------- Theme ---------- */
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
    const btn = $('#themeToggle');
    if (btn) {
      btn.replaceChildren(iconEl(theme === 'dark' ? 'sun' : 'moon', 20));
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
  }
  function toggleTheme() {
    const next = Store.getSettings().theme === 'dark' ? 'light' : 'dark';
    Store.updateSettings({ theme: next });
    applyTheme(next);
    changed();
  }

  /* ---------- Sidebar + top bar ---------- */
  function closeNav() {
    const sb = $('#sidebar');
    const ov = $('#overlay');
    if (sb) sb.classList.remove('open');
    if (ov) ov.classList.remove('show');
  }
  function openNav() {
    $('#sidebar').classList.add('open');
    $('#overlay').classList.add('show');
  }

  function buildSidebar() {
    const sb = $('#sidebar');
    if (!sb) return;
    sb.replaceChildren(
      h('a', { class: 'brand', href: link('dashboard'), 'aria-label': 'StudySphere home' },
        h('span', { class: 'brand-mark' }, iconEl('book', 20)),
        h('span', { class: 'brand-name', text: 'StudySphere' })
      ),
      h('nav', { class: 'nav', 'aria-label': 'Main navigation' },
        NAV.map((n) =>
          h('a', {
            class: 'nav-link' + (n.id === PAGE ? ' active' : ''),
            href: link(n.id),
            'aria-current': n.id === PAGE ? 'page' : null
          }, iconEl(n.id, 20), h('span', { text: n.label }))
        )
      ),
      h('div', { class: 'sidebar-foot' },
        h('div', { class: 'side-streak' },
          h('span', { class: 'side-streak-icon' }, iconEl('flame', 22)),
          h('div', {}, h('strong', { id: 'sideStreak', text: '0 day streak' }), h('small', { id: 'sideStreakHint', text: '' }))
        ),
        h('button', { class: 'nav-link nav-button', type: 'button', onclick: openSettings }, iconEl('settings', 20), h('span', { text: 'Settings' }))
      )
    );
    if (!$('#overlay')) {
      document.body.appendChild(h('div', { id: 'overlay', class: 'overlay', onclick: closeNav }));
    }
    $$('.nav-link', sb).forEach((a) => a.addEventListener('click', closeNav));
  }

  function buildTopbar() {
    const bar = $('#topbar');
    if (!bar) return;
    bar.replaceChildren(
      h('button', { class: 'btn-icon menu-btn', type: 'button', 'aria-label': 'Open menu', onclick: openNav }, iconEl('menu', 22)),
      h('div', { class: 'topbar-title' },
        h('h1', { text: document.body.dataset.title || 'StudySphere' }),
        h('p', { text: document.body.dataset.subtitle || '' })
      ),
      h('div', { class: 'topbar-actions' },
        h('button', { id: 'themeToggle', class: 'btn-icon', type: 'button', onclick: toggleTheme }),
        h('button', { class: 'btn-icon', type: 'button', 'aria-label': 'Open settings', onclick: openSettings }, iconEl('settings', 20))
      )
    );
  }

  function refreshStreak() {
    const el = $('#sideStreak');
    if (!el) return;
    const st = Stats.streaks();
    el.textContent = `${st.current} day streak`;
    const hint = $('#sideStreakHint');
    if (hint) hint.textContent = st.studiedToday ? 'Studied today' : st.current ? 'Study today to keep it' : 'Study today to start one';
  }

  /* Fill <span data-icon="name"> placeholders written in the HTML */
  function hydrateIcons() {
    $$('[data-icon]').forEach((el) => {
      el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size) || 20); // static trusted markup
    });
  }

  function init() {
    Store.seedIfFirstLaunch();
    hydrateIcons();
    buildSidebar();
    buildTopbar();
    applyTheme(Store.getSettings().theme);
    refreshStreak();
    document.addEventListener('studysphere:datachanged', refreshStreak);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeNav();
    });
    // Another tab changed the data: refresh this page too
    window.addEventListener('storage', () => {
      applyTheme(Store.getSettings().theme);
      changed();
    });
  }

  init();

  return {
    $, $$, h, icon, iconEl, link,
    toast, openModal, confirmDialog, openSettings, download,
    fmtMinutes, fmtDate, fmtTime, greeting,
    changed, applyTheme
  };
})();
