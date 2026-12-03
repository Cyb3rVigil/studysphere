/* ==========================================================
   progress.js  -  analytics page. All numbers and chart data
   come from LocalStorage (through Stats in storage.js).
   Charts use Chart.js loaded from a CDN.
   ========================================================== */
(function () {
  const { $, h, fmtMinutes, fmtDate } = App;
  const charts = {};
  const PALETTE = ['#16A34A', '#166534', '#4ADE80', '#0D9488', '#65A30D', '#2563EB', '#D97706', '#9333EA'];

  function css(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function setEmpty(canvasId, isEmpty) {
    $('#' + canvasId).hidden = isEmpty;
    $('#' + canvasId + 'Empty').hidden = !isEmpty;
  }

  function draw(canvasId, config) {
    if (charts[canvasId]) charts[canvasId].destroy();
    charts[canvasId] = new Chart($('#' + canvasId), config);
  }

  function baseOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: css('--muted'), usePointStyle: true, boxWidth: 8 } } }
    };
  }
  function axes(stacked) {
    const tick = { color: css('--muted') };
    const grid = { color: css('--border') };
    return {
      x: { stacked: !!stacked, ticks: tick, grid: { display: false } },
      y: { stacked: !!stacked, beginAtZero: true, ticks: tick, grid, title: { display: true, text: 'Minutes', color: css('--muted') } }
    };
  }

  /* ---------- Summary cards ---------- */
  function renderCards(data, act) {
    const goal = data.settings.dailyGoal;
    const today = Dates.today();
    const sumOf = (keys) => keys.reduce((s, k) => s + (act[k] ? act[k].minutes : 0), 0);
    const monthPrefix = today.slice(0, 7);
    const monthMinutes = Object.keys(act).filter((k) => k.startsWith(monthPrefix)).reduce((s, k) => s + act[k].minutes, 0);
    const todayMinutes = act[today] ? act[today].minutes : 0;
    const done = data.tasks.filter((t) => t.completed).length;
    const pending = data.tasks.length - done;
    const todaySessions = data.sessions.filter((s) => s.date === today).length;

    $('#cardToday').textContent = fmtMinutes(todayMinutes);
    $('#cardWeek').textContent = fmtMinutes(sumOf(Dates.lastDays(7)));
    $('#cardMonth').textContent = fmtMinutes(monthMinutes);
    $('#cardSessions').textContent = String(data.sessions.length);
    $('#cardSessionsSub').textContent = `${todaySessions} today`;
    $('#cardGoal').textContent = `${Stats.goalPercent(todayMinutes, goal)}%`;
    $('#cardGoalSub').textContent = `Goal: ${fmtMinutes(goal)} a day`;
    $('#cardTasks').textContent = `${done} / ${pending}`;
    $('#cardTasksSub').textContent = 'Completed / pending';
  }

  /* ---------- Charts ---------- */
  function renderCharts(data, act) {
    if (typeof Chart === 'undefined') {
      ['weeklyChart', 'monthChart', 'subjectChart', 'taskChart'].forEach((id) => {
        $('#' + id).hidden = true;
        const msg = $('#' + id + 'Empty');
        msg.hidden = false;
        msg.textContent = 'Charts could not load. Check your internet connection and refresh (Chart.js is loaded from a CDN).';
      });
      return;
    }
    const goal = data.settings.dailyGoal;
    const green = css('--primary');
    const dark = css('--primary-dark-chart');

    /* Weekly: focus minutes + task minutes per day, with a goal line */
    const week = Dates.lastDays(7);
    const weekHasData = week.some((k) => act[k] && act[k].minutes > 0);
    setEmpty('weeklyChart', !weekHasData);
    if (weekHasData) {
      draw('weeklyChart', {
        type: 'bar',
        data: {
          labels: week.map((k) => Dates.parse(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })),
          datasets: [
            { label: 'Focus sessions', data: week.map((k) => (act[k] ? act[k].focusMinutes : 0)), backgroundColor: green, borderRadius: 6 },
            { label: 'Completed tasks', data: week.map((k) => (act[k] ? act[k].taskMinutes : 0)), backgroundColor: dark, borderRadius: 6 },
            { type: 'line', label: 'Daily goal', data: week.map(() => goal), borderColor: '#D97706', borderDash: [6, 4], borderWidth: 2, pointRadius: 0 }
          ]
        },
        options: { ...baseOptions(), scales: axes(true) }
      });
    }

    /* Monthly: every day of the current month */
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const monthKeys = Array.from({ length: daysInMonth }, (_, i) => Dates.key(new Date(now.getFullYear(), now.getMonth(), i + 1)));
    const monthHasData = monthKeys.some((k) => act[k] && act[k].minutes > 0);
    setEmpty('monthChart', !monthHasData);
    if (monthHasData) {
      draw('monthChart', {
        type: 'line',
        data: {
          labels: monthKeys.map((k) => String(Number(k.slice(8)))),
          datasets: [{
            label: 'Study minutes', data: monthKeys.map((k) => (k <= Dates.today() ? (act[k] ? act[k].minutes : 0) : null)),
            borderColor: green, backgroundColor: 'rgba(22,163,74,0.15)', fill: true, tension: 0.35, pointRadius: 3, spanGaps: false
          }]
        },
        options: { ...baseOptions(), scales: axes(false) }
      });
    }

    /* Subject distribution */
    const subjects = Object.entries(Stats.subjectMinutes(data)).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]);
    setEmpty('subjectChart', !subjects.length);
    if (subjects.length) {
      draw('subjectChart', {
        type: 'doughnut',
        data: {
          labels: subjects.map(([n]) => n),
          datasets: [{ data: subjects.map(([, m]) => m), backgroundColor: subjects.map((_, i) => PALETTE[i % PALETTE.length]), borderColor: css('--card'), borderWidth: 3 }]
        },
        options: {
          ...baseOptions(), cutout: '62%',
          plugins: {
            ...baseOptions().plugins,
            legend: { position: 'bottom', labels: { color: css('--muted'), usePointStyle: true, boxWidth: 8 } },
            tooltip: { callbacks: { label: (c) => ` ${c.label}: ${fmtMinutes(c.parsed)}` } }
          }
        }
      });
    }

    /* Completed vs pending vs overdue */
    const counts = { Completed: 0, Pending: 0, Overdue: 0 };
    data.tasks.forEach((t) => {
      const s = Stats.taskStatus(t);
      if (s === 'completed') counts.Completed += 1;
      else if (s === 'overdue') counts.Overdue += 1;
      else counts.Pending += 1;
    });
    setEmpty('taskChart', data.tasks.length === 0);
    if (data.tasks.length) {
      draw('taskChart', {
        type: 'doughnut',
        data: {
          labels: Object.keys(counts),
          datasets: [{ data: Object.values(counts), backgroundColor: [green, '#2563EB', '#DC2626'], borderColor: css('--card'), borderWidth: 3 }]
        },
        options: {
          ...baseOptions(), cutout: '62%',
          plugins: { legend: { position: 'bottom', labels: { color: css('--muted'), usePointStyle: true, boxWidth: 8 } } }
        }
      });
    }
  }

  /* ---------- Activity history ---------- */
  function renderHistory(data, act) {
    const goal = data.settings.dailyGoal;
    const days = Object.keys(act).filter((k) => act[k].minutes > 0).sort().reverse().slice(0, 30);
    const body = $('#historyBody');
    $('#historyEmpty').hidden = days.length > 0;
    $('#historyTable').hidden = days.length === 0;
    body.replaceChildren(
      ...days.map((k) => {
        const a = act[k];
        const percent = Stats.goalPercent(a.minutes, goal);
        return h('tr', {},
          h('td', { text: fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }),
          h('td', { text: fmtMinutes(a.minutes) }),
          h('td', { text: String(a.sessions) }),
          h('td', { text: String(a.tasksDone) }),
          h('td', {}, h('span', { class: 'badge ' + (percent >= 100 ? 'badge-success' : 'badge-subject'), text: percent >= 100 ? 'Goal met' : `${percent}%` }))
        );
      })
    );
  }

  function render() {
    const data = Store.load();
    const act = Stats.activityByDate(data);
    renderCards(data, act);
    renderCharts(data, act);
    renderHistory(data, act);
  }

  render();
  Achievements.check();
  document.addEventListener('studysphere:datachanged', render);
})();
