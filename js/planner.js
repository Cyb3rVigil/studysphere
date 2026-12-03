/* ==========================================================
   planner.js  -  Study Planner: add, edit, delete, complete,
   filter, search and group tasks. Data lives in LocalStorage.
   ========================================================== */
(function () {
  const { $, h, iconEl, fmtMinutes, fmtTime, fmtDate } = App;

  const form = $('#taskForm');
  const fields = {
    subject: $('#fSubject'),
    title: $('#fTitle'),
    date: $('#fDate'),
    start: $('#fStart'),
    end: $('#fEnd'),
    priority: $('#fPriority')
  };
  const editingId = $('#editingId');
  const formTitle = $('#formTitle');
  const submitBtn = $('#submitBtn');
  const cancelBtn = $('#cancelEdit');

  const filters = {
    search: $('#qSearch'),
    subject: $('#qSubject'),
    date: $('#qDate'),
    status: $('#qStatus')
  };

  /* ---------- Validation ---------- */
  function readForm() {
    return {
      subject: fields.subject.value.trim(),
      title: fields.title.value.trim(),
      date: fields.date.value,
      start: fields.start.value,
      end: fields.end.value,
      priority: fields.priority.value
    };
  }

  function validate(v) {
    const errors = {};
    if (!v.subject) errors.subject = 'Enter a subject name.';
    else if (v.subject.length > 40) errors.subject = 'Keep the subject under 40 characters.';
    if (!v.title) errors.title = 'Describe the topic or task.';
    else if (v.title.length > 120) errors.title = 'Keep the description under 120 characters.';
    if (!v.date) errors.date = 'Choose a study date.';
    else if (!Dates.isValidKey(v.date)) errors.date = 'Enter a valid date.';
    if (!v.start) errors.start = 'Choose a start time.';
    if (!v.end) errors.end = 'Choose an end time.';
    if (v.start && v.end && Dates.toMinutes(v.end) <= Dates.toMinutes(v.start)) {
      errors.end = 'End time must be after the start time.';
    }
    if (!['low', 'medium', 'high'].includes(v.priority)) errors.priority = 'Choose a priority.';
    return errors;
  }

  function showErrors(errors) {
    Object.keys(fields).forEach((name) => {
      const msg = $(`#err-${name}`);
      msg.textContent = errors[name] || '';
      fields[name].classList.toggle('invalid', !!errors[name]);
      fields[name].setAttribute('aria-invalid', errors[name] ? 'true' : 'false');
    });
  }

  /* ---------- Form state ---------- */
  function resetForm() {
    form.reset();
    editingId.value = '';
    fields.date.value = Dates.today();
    fields.priority.value = 'medium';
    formTitle.textContent = 'Add a study task';
    submitBtn.textContent = 'Add task';
    cancelBtn.hidden = true;
    showErrors({});
  }

  function startEdit(task) {
    editingId.value = task.id;
    fields.subject.value = task.subject;
    fields.title.value = task.title;
    fields.date.value = task.date;
    fields.start.value = task.start;
    fields.end.value = task.end;
    fields.priority.value = task.priority;
    formTitle.textContent = 'Edit study task';
    submitBtn.textContent = 'Save changes';
    cancelBtn.hidden = false;
    showErrors({});
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    fields.title.focus();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const values = readForm();
    const errors = validate(values);
    showErrors(errors);
    if (Object.keys(errors).length) {
      App.toast('Please fix the highlighted fields.', 'error');
      const first = Object.keys(fields).find((n) => errors[n]);
      fields[first].focus();
      return;
    }
    if (editingId.value) {
      Store.updateTask(editingId.value, values);
      App.toast('Task updated.');
    } else {
      Store.addTask(values);
      App.toast('Task added to your planner.');
    }
    resetForm();
    App.changed();
  });

  cancelBtn.addEventListener('click', () => {
    resetForm();
    App.toast('Edit cancelled.');
  });

  /* ---------- Filtering ---------- */
  function applyFilters(tasks) {
    const q = filters.search.value.trim().toLowerCase();
    return tasks.filter((t) => {
      if (q && !(t.title.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q))) return false;
      if (filters.subject.value && t.subject !== filters.subject.value) return false;
      if (filters.date.value && t.date !== filters.date.value) return false;
      if (filters.status.value && Stats.taskStatus(t) !== filters.status.value) return false;
      return true;
    });
  }

  function filtersActive() {
    return !!(filters.search.value.trim() || filters.subject.value || filters.date.value || filters.status.value);
  }

  function clearFilters() {
    filters.search.value = '';
    filters.subject.value = '';
    filters.date.value = '';
    filters.status.value = '';
    renderList();
  }

  /* Keep the subject dropdown + datalist in sync with saved tasks */
  function syncSubjects(tasks) {
    const subjects = [...new Set(tasks.map((t) => t.subject))].sort((a, b) => a.localeCompare(b));
    const current = filters.subject.value;
    filters.subject.replaceChildren(
      h('option', { value: '', text: 'All subjects' }),
      ...subjects.map((s) => h('option', { value: s, text: s }))
    );
    filters.subject.value = subjects.includes(current) ? current : '';
    $('#subjectList').replaceChildren(...subjects.map((s) => h('option', { value: s })));
  }

  /* ---------- Rendering ---------- */
  function taskItem(task) {
    const status = Stats.taskStatus(task);
    const checkBtn = h('button', {
      class: 'check-btn' + (task.completed ? ' done' : ''),
      type: 'button',
      'aria-pressed': task.completed ? 'true' : 'false',
      'aria-label': task.completed ? `Mark "${task.title}" as not completed` : `Mark "${task.title}" as completed`,
      onclick: () => {
        const updated = Store.toggleTask(task.id);
        App.toast(updated.completed ? 'Task completed. Nice work!' : 'Task moved back to pending.');
        Achievements.check();
        App.changed();
      }
    }, task.completed ? iconEl('check', 16) : null);

    const editBtn = h('button', {
      class: 'btn-icon', type: 'button', title: 'Edit task', 'aria-label': `Edit "${task.title}"`,
      onclick: () => startEdit(task)
    }, iconEl('edit', 18));

    const delBtn = h('button', {
      class: 'btn-icon danger', type: 'button', title: 'Delete task', 'aria-label': `Delete "${task.title}"`,
      onclick: async () => {
        const yes = await App.confirmDialog({
          title: 'Delete this task?',
          message: `"${task.title}" will be removed from your planner. This cannot be undone.`,
          confirmText: 'Delete task'
        });
        if (!yes) return;
        Store.deleteTask(task.id);
        if (editingId.value === task.id) resetForm();
        App.toast('Task deleted.');
        App.changed();
      }
    }, iconEl('trash', 18));

    return h('li', { class: `task-item priority-${task.priority} status-${status}` },
      checkBtn,
      h('div', { class: 'task-main' },
        h('strong', { class: 'task-title', text: task.title }),
        h('div', { class: 'task-meta' },
          h('span', { class: 'badge badge-subject', text: task.subject }),
          h('span', { class: 'meta-item' }, iconEl('calendar', 14), ' ' + fmtDate(task.date)),
          h('span', { class: 'meta-item' }, iconEl('clock', 14), ` ${fmtTime(task.start)} to ${fmtTime(task.end)} (${fmtMinutes(Stats.taskMinutes(task))})`)
        )
      ),
      h('div', { class: 'task-side' },
        status === 'overdue' ? h('span', { class: 'badge badge-danger', text: 'Overdue' }) : null,
        h('span', { class: `badge badge-${task.priority}`, text: task.priority }),
        h('div', { class: 'task-actions' }, editBtn, delBtn)
      )
    );
  }

  function group(title, tasks, tone) {
    if (!tasks.length) return null;
    return h('section', { class: `task-group ${tone}` },
      h('h3', {}, title, h('span', { class: 'count', text: String(tasks.length) })),
      h('ul', { class: 'task-list' }, tasks.map(taskItem))
    );
  }

  function renderSummary(all) {
    const counts = { upcoming: 0, overdue: 0, completed: 0 };
    all.forEach((t) => (counts[Stats.taskStatus(t)] += 1));
    $('#sumUpcoming').textContent = String(counts.upcoming);
    $('#sumOverdue').textContent = String(counts.overdue);
    $('#sumCompleted').textContent = String(counts.completed);
  }

  function renderList() {
    const all = Store.getTasks();
    syncSubjects(all);
    renderSummary(all);
    const container = $('#taskContainer');

    if (!all.length) {
      container.replaceChildren(
        h('div', { class: 'empty-state' },
          iconEl('planner', 40),
          h('h3', { text: 'No study tasks yet' }),
          h('p', { text: 'Add your first task using the form. Pick a subject, a date and a time block.' }),
          h('button', { class: 'btn btn-primary', type: 'button', text: 'Add your first task', onclick: () => fields.subject.focus() })
        )
      );
      return;
    }

    const shown = applyFilters(all);
    $('#resultCount').textContent = filtersActive() ? `${shown.length} of ${all.length} tasks` : `${all.length} tasks`;
    $('#clearFilters').hidden = !filtersActive();

    if (!shown.length) {
      container.replaceChildren(
        h('div', { class: 'empty-state' },
          iconEl('planner', 40),
          h('h3', { text: 'No tasks match your filters' }),
          h('p', { text: 'Try a different search or clear the filters.' }),
          h('button', { class: 'btn btn-ghost', type: 'button', text: 'Clear filters', onclick: clearFilters })
        )
      );
      return;
    }

    const byTime = (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start);
    const overdue = shown.filter((t) => Stats.taskStatus(t) === 'overdue').sort(byTime);
    const upcoming = shown.filter((t) => Stats.taskStatus(t) === 'upcoming').sort(byTime);
    const done = shown.filter((t) => t.completed).sort((a, b) => byTime(b, a));
    container.replaceChildren(
      ...[
        group('Overdue', overdue, 'tone-danger'),
        group('Upcoming', upcoming, 'tone-upcoming'),
        group('Completed', done, 'tone-done')
      ].filter(Boolean)
    );
  }

  Object.values(filters).forEach((el) => {
    el.addEventListener('input', renderList);
    el.addEventListener('change', renderList);
  });
  $('#clearFilters').addEventListener('click', clearFilters);

  resetForm();
  renderList();
  Achievements.check();
  document.addEventListener('studysphere:datachanged', renderList);
})();
