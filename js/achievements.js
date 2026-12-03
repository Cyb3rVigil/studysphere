/* ==========================================================
   achievements.js  -  badges, unlocking and the Achievements page
   Loaded on every page so a badge can unlock the moment you
   finish a task or a focus session.
   ========================================================== */
const Achievements = (function () {
  const h = App.h;

  /* Each badge reads one number from the study snapshot */
  const DEFS = [
    { id: 'first_step', title: 'First Step', desc: 'Complete your first study task.', icon: 'flag',
      target: () => 1, current: (s) => s.tasksDone, unit: 'task' },
    { id: 'focus_master', title: 'Focus Master', desc: 'Complete five focus sessions.', icon: 'focus',
      target: () => 5, current: (s) => s.sessions, unit: 'session' },
    { id: 'consistent_learner', title: 'Consistent Learner', desc: 'Study three consecutive days.', icon: 'calendar',
      target: () => 3, current: (s) => s.longest, unit: 'day' },
    { id: 'week_warrior', title: 'Week Warrior', desc: 'Study seven consecutive days.', icon: 'flame',
      target: () => 7, current: (s) => s.longest, unit: 'day' },
    { id: 'study_champion', title: 'Study Champion', desc: 'Complete fifty tasks.', icon: 'trophy',
      target: () => 50, current: (s) => s.tasksDone, unit: 'task' },
    { id: 'goal_getter', title: 'Goal Getter', desc: 'Reach your daily study target.', icon: 'target',
      target: (s) => s.goal, current: (s) => s.bestMinutes, unit: 'min' }
  ];

  function snapshot(data) {
    const d = data || Store.load();
    const act = Stats.activityByDate(d);
    const streak = Stats.streaks(d);
    const bestMinutes = Math.max(0, ...Object.values(act).map((a) => a.minutes));
    const totalMinutes = Object.values(act).reduce((sum, a) => sum + a.minutes, 0);
    return {
      data: d,
      tasksDone: d.tasks.filter((t) => t.completed).length,
      sessions: d.sessions.length,
      longest: streak.longest,
      current: streak.current,
      bestMinutes,
      totalMinutes,
      goal: d.settings.dailyGoal,
      streak,
      activity: act
    };
  }

  /* Returns every badge with its progress and locked/unlocked state */
  function evaluate(data) {
    const snap = snapshot(data);
    const stored = snap.data.unlocked;
    return DEFS.map((def) => {
      const target = def.target(snap);
      const current = def.current(snap);
      const met = current >= target;
      return {
        ...def,
        targetValue: target,
        currentValue: Math.min(current, target),
        percent: target ? Math.min(100, Math.round((current / target) * 100)) : 0,
        met,
        unlocked: met || !!stored[def.id], // once unlocked, it stays unlocked
        unlockedOn: stored[def.id] || null
      };
    });
  }

  /* Save new unlocks and show a toast */
  function check() {
    const data = Store.load();
    const results = evaluate(data);
    const fresh = results.filter((r) => r.met && !data.unlocked[r.id]);
    if (!fresh.length) return [];
    const unlocked = { ...data.unlocked };
    fresh.forEach((r) => (unlocked[r.id] = Dates.today()));
    Store.setUnlocked(unlocked);
    App.toast(
      fresh.length === 1
        ? `Achievement unlocked: ${fresh[0].title}`
        : `${fresh.length} achievements unlocked: ${fresh.map((f) => f.title).join(', ')}`
    );
    App.changed();
    return fresh;
  }

  /* ---------- Page rendering ---------- */
  const MILESTONES = [
    { label: 'Study time', steps: [60, 300, 600, 1500, 3000, 6000], read: (s) => s.totalMinutes,
      format: (v) => App.fmtMinutes(v) },
    { label: 'Tasks completed', steps: [1, 5, 10, 25, 50, 100], read: (s) => s.tasksDone, format: (v) => `${v} tasks` },
    { label: 'Focus sessions', steps: [1, 5, 10, 25, 50, 100], read: (s) => s.sessions, format: (v) => `${v} sessions` }
  ];

  function statBox(iconName, value, label) {
    return h('div', { class: 'card ach-stat' },
      h('span', { class: 'ach-stat-icon' }, App.iconEl(iconName, 22)),
      h('div', {}, h('strong', { text: value }), h('span', { text: label }))
    );
  }

  function badgeCard(b) {
    const goalLabel = b.unit === 'min' ? `${b.currentValue} / ${b.targetValue} min` : `${b.currentValue} / ${b.targetValue} ${b.unit}${b.targetValue > 1 ? 's' : ''}`;
    return h('article', { class: 'badge-card ' + (b.unlocked ? 'unlocked' : 'locked') },
      h('div', { class: 'badge-icon' }, App.iconEl(b.unlocked ? b.icon : 'lock', 28)),
      h('h3', { text: b.title }),
      h('p', { text: b.desc }),
      h('div', { class: 'progress-bar', role: 'progressbar', 'aria-valuenow': String(b.unlocked ? 100 : b.percent), 'aria-valuemin': '0', 'aria-valuemax': '100' },
        h('span', { style: `width:${b.unlocked ? 100 : b.percent}%` })
      ),
      h('small', { text: b.unlocked ? (b.unlockedOn ? `Unlocked ${App.fmtDate(b.unlockedOn, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Unlocked') : goalLabel })
    );
  }

  function milestoneRow(m, snap) {
    const value = m.read(snap);
    const next = m.steps.find((s) => value < s);
    const prev = [...m.steps].reverse().find((s) => value >= s) || 0;
    const done = next === undefined;
    const pct = done ? 100 : Math.round(((value - prev) / (next - prev)) * 100);
    return h('div', { class: 'milestone' },
      h('div', { class: 'milestone-top' },
        h('strong', { text: m.label }),
        h('span', { text: done ? 'All milestones reached' : `Next: ${m.format(next)}` })
      ),
      h('div', { class: 'progress-bar' }, h('span', { style: `width:${pct}%` })),
      h('small', { text: `${m.format(Math.round(value))} so far` })
    );
  }

  function streakStrip(snap) {
    const days = Dates.lastDays(28);
    return h('div', { class: 'streak-strip', role: 'img', 'aria-label': 'Study activity over the last 28 days' },
      days.map((k) => {
        const active = snap.streak.set.has(k);
        return h('span', {
          class: 'streak-day' + (active ? ' active' : '') + (k === Dates.today() ? ' today' : ''),
          title: `${App.fmtDate(k)}: ${active ? 'studied' : 'no study recorded'}`
        });
      })
    );
  }

  function render() {
    const grid = App.$('#badgeGrid');
    if (!grid) return;
    const snap = snapshot();
    const results = evaluate(snap.data);
    const unlockedCount = results.filter((r) => r.unlocked).length;

    App.$('#achStats').replaceChildren(
      statBox('flame', `${snap.current} ${snap.current === 1 ? 'day' : 'days'}`, 'Current streak'),
      statBox('trophy', `${snap.longest} ${snap.longest === 1 ? 'day' : 'days'}`, 'Longest streak'),
      statBox('star', `${unlockedCount} of ${results.length}`, 'Badges unlocked'),
      statBox('check', String(snap.tasksDone), 'Tasks completed')
    );
    grid.replaceChildren(...results.map(badgeCard));
    App.$('#milestoneList').replaceChildren(...MILESTONES.map((m) => milestoneRow(m, snap)));
    App.$('#streakStrip').replaceChildren(streakStrip(snap));
    App.$('#streakNote').textContent = snap.streak.studiedToday
      ? 'You have studied today. Your streak is safe.'
      : snap.current
        ? 'Complete a task or a focus session today to keep your streak going.'
        : 'Complete a task or a focus session today to start a streak.';
  }

  check();
  render();
  document.addEventListener('studysphere:datachanged', render);

  return { DEFS, snapshot, evaluate, check, render };
})();
