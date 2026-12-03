/* ==========================================================
   storage.js  -  LocalStorage layer + date helpers + statistics
   Everything the app saves lives under ONE key as ONE object:
   {
     tasks:    [{ id, subject, title, date, start, end, priority,
                  completed, completedAt, createdAt }],
     sessions: [{ id, date, minutes, subject, completedAt }],
     settings: { name, dailyGoal, theme, focus, shortBreak, longBreak, sound },
     unlocked: { achievementId: 'YYYY-MM-DD' },
     meta:     { seeded }
   }
   ========================================================== */

/* ---------- Date helpers (all dates are local "YYYY-MM-DD" keys) ---------- */
const Dates = {
  key(date) {
    const d = date || new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  },
  today() {
    return Dates.key(new Date());
  },
  parse(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  },
  addDays(key, n) {
    const d = Dates.parse(key);
    d.setDate(d.getDate() + n);
    return Dates.key(d);
  },
  /* Last n day keys, oldest first, ending today */
  lastDays(n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) out.push(Dates.addDays(Dates.today(), -i));
    return out;
  },
  toMinutes(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  },
  nowHHMM() {
    const n = new Date();
    return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
  },
  isValidKey(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
    return Dates.key(Dates.parse(key)) === key;
  }
};

/* ---------- Store: load / save / CRUD ---------- */
const Store = (function () {
  const KEY = 'studysphere_data_v1';
  let fallback = null; // in-memory copy used if LocalStorage is blocked
  let healthy = true;
  let warned = false;   // show the storage-error toast only once per page

  function defaults() {
    return {
      tasks: [],
      sessions: [],
      settings: {
        name: 'Student',
        dailyGoal: 120,
        theme: 'light',
        focus: 25,
        shortBreak: 5,
        longBreak: 15,
        sound: true
      },
      unlocked: {},
      meta: { seeded: false }
    };
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function load() {
    let data = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) data = JSON.parse(raw);
      healthy = true;
    } catch (err) {
      healthy = false;
      console.warn('StudySphere: could not read LocalStorage.', err);
      data = fallback;
    }
    if (!data) data = fallback || defaults();
    const d = defaults();
    return {
      tasks: Array.isArray(data.tasks) ? data.tasks : [],
      sessions: Array.isArray(data.sessions) ? data.sessions : [],
      settings: { ...d.settings, ...(data.settings || {}) },
      unlocked: data.unlocked || {},
      meta: { ...d.meta, ...(data.meta || {}) }
    };
  }

  function save(data) {
    fallback = data;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      healthy = true;
      return true;
    } catch (err) {
      healthy = false;
      console.warn('StudySphere: could not write LocalStorage.', err);
      // Defer the toast: App may still be starting up when the very first save happens.
      if (!warned) {
        warned = true;
        setTimeout(() => {
          if (typeof App !== 'undefined') App.toast('Storage is unavailable, so changes will be lost when you close this tab.', 'error');
        }, 0);
      }
      return false;
    }
  }

  /* ----- Tasks ----- */
  function getTasks() {
    return load().tasks;
  }
  function addTask(task) {
    const data = load();
    const t = {
      id: uid(),
      subject: task.subject,
      title: task.title,
      date: task.date,
      start: task.start,
      end: task.end,
      priority: task.priority,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString()
    };
    data.tasks.push(t);
    save(data);
    return t;
  }
  function updateTask(id, patch) {
    const data = load();
    const t = data.tasks.find((x) => x.id === id);
    if (!t) return null;
    Object.assign(t, patch);
    save(data);
    return t;
  }
  function deleteTask(id) {
    const data = load();
    data.tasks = data.tasks.filter((x) => x.id !== id);
    save(data);
  }
  function toggleTask(id) {
    const data = load();
    const t = data.tasks.find((x) => x.id === id);
    if (!t) return null;
    t.completed = !t.completed;
    t.completedAt = t.completed ? new Date().toISOString() : null;
    save(data);
    return t;
  }

  /* ----- Focus sessions ----- */
  function getSessions() {
    return load().sessions;
  }
  function addSession(session) {
    const data = load();
    const s = {
      id: uid(),
      date: Dates.today(),
      minutes: session.minutes,
      subject: session.subject || 'General',
      completedAt: new Date().toISOString()
    };
    data.sessions.push(s);
    save(data);
    return s;
  }

  /* ----- Settings ----- */
  function getSettings() {
    return load().settings;
  }
  function updateSettings(patch) {
    const data = load();
    data.settings = { ...data.settings, ...patch };
    save(data);
    return data.settings;
  }

  /* ----- Achievements ----- */
  function getUnlocked() {
    return load().unlocked;
  }
  function setUnlocked(unlocked) {
    const data = load();
    data.unlocked = unlocked;
    save(data);
  }

  /* ----- Clear everything (sample data is NOT re-added afterwards) ----- */
  function clearAll() {
    const data = defaults();
    data.meta.seeded = true;
    save(data);
  }

  /* ----- Sample data, first launch only ----- */
  function seedIfFirstLaunch() {
    const data = load();
    if (data.meta.seeded) return false;
    const today = Dates.today();
    const at = (offset, hour) => {
      const d = Dates.parse(Dates.addDays(today, offset));
      d.setHours(hour, 0, 0, 0);
      return d.toISOString();
    };
    const task = (offset, subject, title, start, end, priority, done) => ({
      id: uid(),
      subject,
      title,
      date: Dates.addDays(today, offset),
      start,
      end,
      priority,
      completed: done,
      completedAt: done ? (offset === 0 ? new Date().toISOString() : at(offset, 19)) : null,
      createdAt: at(offset - 1, 9)
    });
    data.tasks = [
      task(-9, 'Mathematics', 'Linear algebra: eigenvalues and eigenvectors', '18:00', '19:00', 'high', true),
      task(-8, 'Physics', 'Optics numerical problems', '17:00', '18:00', 'medium', true),
      task(-7, 'Computer Science', 'Binary trees revision', '19:00', '20:00', 'medium', true),
      task(-4, 'English', 'Essay outline for literature seminar', '16:00', '17:00', 'low', true),
      task(-3, 'Chemistry', 'Organic reaction mechanisms', '18:00', '19:30', 'high', true),
      task(-2, 'Mathematics', 'Calculus practice set', '16:00', '17:30', 'high', true),
      task(-1, 'Computer Science', 'DBMS normalization notes', '17:00', '18:00', 'medium', true),
      task(-1, 'English', 'Read chapters 4 and 5', '20:00', '21:00', 'high', false),
      task(0, 'Computer Science', 'Revise JavaScript closures', '09:00', '10:00', 'medium', true),
      task(0, 'Physics', 'Thermodynamics problem set', '17:00', '18:30', 'high', false),
      task(0, 'Mathematics', 'Probability worksheet', '19:30', '20:30', 'medium', false),
      task(1, 'Chemistry', 'Lab report draft', '15:00', '16:30', 'medium', false),
      task(2, 'Computer Science', 'Mini project: polish the UI', '10:00', '12:00', 'high', false),
      task(4, 'English', 'Presentation practice', '18:00', '18:45', 'low', false)
    ];
    const session = (offset, subject, minutes) => ({
      id: uid(),
      date: Dates.addDays(today, offset),
      minutes,
      subject,
      completedAt: at(offset, 17)
    });
    data.sessions = [
      session(-9, 'Mathematics', 25), session(-9, 'Mathematics', 25),
      session(-8, 'Physics', 25),
      session(-7, 'Computer Science', 25), session(-7, 'Computer Science', 25),
      session(-4, 'English', 25), session(-4, 'English', 25),
      session(-3, 'Chemistry', 25),
      session(-2, 'Mathematics', 25), session(-2, 'Mathematics', 25),
      session(-1, 'Computer Science', 25), session(-1, 'Computer Science', 25),
      session(0, 'Computer Science', 25), session(0, 'Physics', 25)
    ];
    data.meta.seeded = true;
    save(data);
    return true;
  }

  /* ----- Export ----- */
  function exportJSON() {
    return JSON.stringify(load(), null, 2);
  }
  function csvCell(value) {
    let s = String(value === null || value === undefined ? '' : value);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCSV() {
    const data = load();
    const rows = [['type', 'date', 'subject', 'title', 'start', 'end', 'minutes', 'priority', 'status']];
    data.tasks.forEach((t) =>
      rows.push(['task', t.date, t.subject, t.title, t.start, t.end, Stats.taskMinutes(t), t.priority, t.completed ? 'completed' : 'pending'])
    );
    data.sessions.forEach((s) =>
      rows.push(['focus_session', s.date, s.subject, 'Pomodoro focus session', '', '', s.minutes, '', 'completed'])
    );
    return rows.map((r) => r.map(csvCell).join(',')).join('\n');
  }

  return {
    load, save, uid,
    getTasks, addTask, updateTask, deleteTask, toggleTask,
    getSessions, addSession,
    getSettings, updateSettings,
    getUnlocked, setUnlocked,
    clearAll, seedIfFirstLaunch,
    exportJSON, exportCSV,
    isHealthy: () => healthy
  };
})();

/* ---------- Stats: every number in the app is calculated here ---------- */
const Stats = {
  taskMinutes(t) {
    return Math.max(0, Dates.toMinutes(t.end) - Dates.toMinutes(t.start));
  },

  /* 'completed' | 'overdue' | 'upcoming' */
  taskStatus(t) {
    if (t.completed) return 'completed';
    const today = Dates.today();
    if (t.date < today) return 'overdue';
    if (t.date === today && t.end < Dates.nowHHMM()) return 'overdue';
    return 'upcoming';
  },

  /* { 'YYYY-MM-DD': { minutes, focusMinutes, taskMinutes, sessions, tasksDone } }
     Study time = focus session minutes + planned minutes of completed tasks. */
  activityByDate(data) {
    const d = data || Store.load();
    const map = {};
    const day = (k) => (map[k] = map[k] || { minutes: 0, focusMinutes: 0, taskMinutes: 0, sessions: 0, tasksDone: 0 });
    d.sessions.forEach((s) => {
      const a = day(s.date);
      a.minutes += s.minutes;
      a.focusMinutes += s.minutes;
      a.sessions += 1;
    });
    d.tasks.forEach((t) => {
      if (!t.completed) return;
      const k = t.completedAt ? Dates.key(new Date(t.completedAt)) : t.date;
      const a = day(k);
      const m = Stats.taskMinutes(t);
      a.minutes += m;
      a.taskMinutes += m;
      a.tasksDone += 1;
    });
    return map;
  },

  minutesOn(key, data) {
    const a = Stats.activityByDate(data)[key];
    return a ? a.minutes : 0;
  },

  /* A day counts for the streak only if something was actually studied */
  streaks(data) {
    const act = Stats.activityByDate(data);
    const days = Object.keys(act)
      .filter((k) => act[k].minutes > 0 || act[k].sessions > 0 || act[k].tasksDone > 0)
      .sort();
    let longest = 0, run = 0, prev = null;
    days.forEach((k) => {
      run = prev && Dates.addDays(prev, 1) === k ? run + 1 : 1;
      longest = Math.max(longest, run);
      prev = k;
    });
    const set = new Set(days);
    let cursor = Dates.today();
    if (!set.has(cursor)) cursor = Dates.addDays(cursor, -1); // today may not be studied yet
    let current = 0;
    while (set.has(cursor)) {
      current += 1;
      cursor = Dates.addDays(cursor, -1);
    }
    return { current, longest, activeDays: days.length, studiedToday: set.has(Dates.today()), set };
  },

  subjectMinutes(data) {
    const d = data || Store.load();
    const out = {};
    d.sessions.forEach((s) => {
      const n = s.subject || 'General';
      out[n] = (out[n] || 0) + s.minutes;
    });
    d.tasks.forEach((t) => {
      if (t.completed) out[t.subject] = (out[t.subject] || 0) + Stats.taskMinutes(t);
    });
    return out;
  },

  goalPercent(minutes, goal) {
    if (!goal) return 0;
    return Math.min(100, Math.round((minutes / goal) * 100));
  }
};
