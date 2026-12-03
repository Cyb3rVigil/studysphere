/* ==========================================================
   dashboard.js  -  everything on index.html is calculated here
   from LocalStorage data (nothing is hard-coded).
   ========================================================== */
(function () {
  const { $, h, iconEl, fmtMinutes, fmtTime, fmtDate } = App;

  const QUOTES = [
    'Small, steady sessions beat one long cram night.',
    'Start with the hardest topic while your mind is fresh.',
    'A 25 minute focus block is enough to make real progress.',
    'Write down what you will study before you open your books.',
    'Rest is part of studying. Take your breaks.',
    'Progress is quiet. Keep showing up and it adds up.',
    'Teach a topic out loud to check whether you really know it.'
  ];

  function dayOfYear() {
    const now = new Date();
    return Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  }

  /* ---------- Section renderers ---------- */
  function renderHero(data) {
    $('#heroGreeting').textContent = `${App.greeting()}, ${data.settings.name}`;
    $('#heroDate').textContent = new Date().toLocaleDateString(undefined, {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
    const overdue = data.tasks.filter((t) => Stats.taskStatus(t) === 'overdue').length;
    const alert = $('#overdueAlert');
    if (overdue) {
      alert.hidden = false;
      alert.replaceChildren(
        iconEl('alert', 18),
        h('span', { text: `You have ${overdue} overdue ${overdue === 1 ? 'task' : 'tasks'}. ` }),
        h('a', { href: App.link('planner'), text: 'Review them in the planner' })
      );
    } else {
      alert.hidden = true;
    }
  }

  function renderStats(data, act, streak) {
    const today = Dates.today();
    const todayAct = act[today] || { minutes: 0, tasksDone: 0 };
    const goal = data.settings.dailyGoal;
    const percent = Stats.goalPercent(todayAct.minutes, goal);
    const totalDone = data.tasks.filter((t) => t.completed).length;

    $('#statTime').textContent = fmtMinutes(todayAct.minutes);
    $('#statTimeSub').textContent = `Goal: ${fmtMinutes(goal)}`;
    $('#statTasks').textContent = String(todayAct.tasksDone);
    $('#statTasksSub').textContent = `${totalDone} completed in total`;
    $('#statStreak').textContent = `${streak.current} ${streak.current === 1 ? 'day' : 'days'}`;
    $('#statStreakSub').textContent = `Longest: ${streak.longest} ${streak.longest === 1 ? 'day' : 'days'}`;
    $('#statGoal').textContent = `${percent}%`;
    $('#statGoalSub').textContent = percent >= 100 ? 'Daily goal reached' : `${fmtMinutes(Math.max(0, goal - todayAct.minutes))} to go`;
  }

  function scheduleItem(task) {
    const status = Stats.taskStatus(task);
    const check = h('button', {
      class: 'check-btn' + (task.completed ? ' done' : ''),
      type: 'button',
      'aria-label': task.completed ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`,
      'aria-pressed': task.completed ? 'true' : 'false',
      onclick: () => {
        const updated = Store.toggleTask(task.id);
        if (updated.completed) App.toast('Task completed. Nice work!');
        Achievements.check();
        App.changed();
      }
    }, task.completed ? iconEl('check', 16) : null);

    return h('li', { class: `schedule-item priority-${task.priority}` + (task.completed ? ' is-done' : '') },
      check,
      h('div', { class: 'schedule-main' },
        h('strong', { text: task.title }),
        h('span', { text: `${task.subject}  |  ${fmtTime(task.start)} to ${fmtTime(task.end)}` })
      ),
      status === 'overdue' ? h('span', { class: 'badge badge-danger', text: 'Overdue' }) : h('span', { class: `badge badge-${task.priority}`, text: task.priority })
    );
  }

  function renderSchedule(data) {
    const list = $('#scheduleList');
    const today = Dates.today();
    const tasks = data.tasks.filter((t) => t.date === today).sort((a, b) => a.start.localeCompare(b.start));
    $('#scheduleCount').textContent = tasks.length ? `${tasks.filter((t) => t.completed).length} of ${tasks.length} done` : '';
    if (!tasks.length) {
      list.replaceChildren(
        h('li', { class: 'empty-state compact' },
          h('p', { text: 'Nothing is scheduled for today.' }),
          h('a', { class: 'btn btn-primary btn-sm', href: App.link('planner'), text: 'Plan your day' })
        )
      );
      return;
    }
    list.replaceChildren(...tasks.map(scheduleItem));
  }

  function renderRing(data, act) {
    const goal = data.settings.dailyGoal;
    const minutes = (act[Dates.today()] || { minutes: 0 }).minutes;
    const percent = Stats.goalPercent(minutes, goal);
    const circle = $('#ringValue');
    const r = Number(circle.getAttribute('r'));
    const c = 2 * Math.PI * r;
    circle.style.strokeDasharray = String(c);
    circle.style.strokeDashoffset = String(c * (1 - percent / 100));
    $('#ringPercent').textContent = `${percent}%`;
    $('#ringDetail').textContent = `${fmtMinutes(minutes)} of ${fmtMinutes(goal)}`;
  }

  function renderWeek(data, act) {
    const days = Dates.lastDays(7);
    const goal = data.settings.dailyGoal;
    const values = days.map((k) => (act[k] ? act[k].minutes : 0));
    const max = Math.max(goal, ...values, 1);
    const total = values.reduce((a, b) => a + b, 0);
    $('#weekTotal').textContent = `${fmtMinutes(total)} this week`;
    $('#weekChart').replaceChildren(
      ...days.map((k, i) => {
        const pct = Math.round((values[i] / max) * 100);
        return h('div', { class: 'week-col' + (k === Dates.today() ? ' today' : ''), title: `${fmtDate(k)}: ${fmtMinutes(values[i])}` },
          h('span', { class: 'week-value', text: values[i] ? fmtMinutes(values[i]) : '' }),
          h('div', { class: 'week-bar-track' },
            h('div', { class: 'week-bar' + (values[i] >= goal ? ' met' : ''), style: `height:${Math.max(pct, values[i] ? 4 : 0)}%` })
          ),
          h('span', { class: 'week-label', text: Dates.parse(k).toLocaleDateString(undefined, { weekday: 'short' }) })
        );
      })
    );
    $('#weekGoalNote').textContent = `Highlighted bars reached your ${fmtMinutes(goal)} goal.`;
  }

  function renderQuote() {
    $('#quoteText').textContent = QUOTES[dayOfYear() % QUOTES.length];
  }

  function render() {
    const data = Store.load();
    const act = Stats.activityByDate(data);
    const streak = Stats.streaks(data);
    renderHero(data);
    renderStats(data, act, streak);
    renderSchedule(data);
    renderRing(data, act);
    renderWeek(data, act);
    renderQuote();
  }

  /* Quick links to the timer in a chosen mode */
  $('#quickFocus').href = App.link('focus') + '?mode=focus';
  $('#quickShort').href = App.link('focus') + '?mode=short';
  $('#quickLong').href = App.link('focus') + '?mode=long';

  render();
  Achievements.check();
  document.addEventListener('studysphere:datachanged', render);
})();
