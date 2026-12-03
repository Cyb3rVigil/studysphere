# StudySphere - Smart Study Planner

A student productivity web app built with **only HTML5, CSS3 and Vanilla JavaScript**.
No backend, no framework, no build step. All data is saved in your browser's LocalStorage.

## Features

| Module | What it does |
| --- | --- |
| **Dashboard** (`index.html`) | Greeting and date, study time today, tasks completed, current streak, daily goal ring, today's schedule (tick tasks off here), weekly bars, quick links to the timer, daily reminder |
| **Study Planner** (`pages/planner.html`) | Add, edit, delete and complete tasks. Subject, topic, date, start and end time, priority. Search, filter by subject, date and status. Overdue and upcoming groups. Full form validation |
| **Focus Timer** (`pages/focus.html`) | Pomodoro timer (25 / 5 / 15 by default, editable). Start, pause, resume, reset. Circular progress, sound, browser notifications, sessions saved automatically |
| **Progress** (`pages/progress.html`) | Daily, weekly and monthly study time, subject distribution, completed vs pending tasks, focus sessions, goal completion, Chart.js charts, activity history |
| **Achievements** (`pages/achievements.html`) | 6 badges with locked/unlocked states and progress, current and longest streak, streak calendar, study milestones |

Extras: dark/light theme, daily goal setting, export to JSON or CSV, clear all data (with confirmation), toast messages, empty states, mobile sidebar menu.

## How to run

**Option 1 - VS Code Live Server (recommended)**
1. Open the `StudySphere` folder in VS Code.
2. Install the *Live Server* extension.
3. Right-click `index.html` and choose **Open with Live Server**.

**Option 2 - Open directly**
Double-click `index.html`. Everything works from `file://`, but browser notifications may be blocked there. Live Server or any local web server avoids that.

An internet connection is needed for Google Fonts and the Chart.js CDN. Without it the app still works (system fonts are used) and the Progress page shows a short message instead of the charts.

## Project structure

```
StudySphere/
|-- index.html                Dashboard
|-- pages/
|   |-- planner.html
|   |-- focus.html
|   |-- progress.html
|   `-- achievements.html
|-- css/
|   |-- style.css             Design system, layout, shared components
|   |-- dashboard.css  planner.css  focus.css  progress.css  achievements.css
|   `-- responsive.css        Tablet and mobile layouts
|-- js/
|   |-- storage.js            LocalStorage layer, date helpers, all statistics
|   |-- app.js                Sidebar, top bar, theme, toasts, dialogs, settings
|   |-- achievements.js       Badge rules, unlock checks, achievements page
|   |-- dashboard.js          Dashboard (added file)
|   |-- planner.js            Study planner
|   |-- timer.js              Pomodoro timer
|   `-- progress.js           Charts and history
|-- assets/images, assets/icons
`-- README.md
```

Script load order on every page: `storage.js`, `app.js`, `achievements.js`, then the page's own script.

## How the data works

Everything is stored under one LocalStorage key, `studysphere_data_v1`:

```js
{
  tasks:    [{ id, subject, title, date, start, end, priority, completed, completedAt, createdAt }],
  sessions: [{ id, date, minutes, subject, completedAt }],
  settings: { name, dailyGoal, theme, focus, shortBreak, longBreak, sound },
  unlocked: { achievementId: 'YYYY-MM-DD' },
  meta:     { seeded }
}
```

- **Study time** for a day = focus session minutes + planned minutes of tasks you completed that day.
- **Streaks** use real calendar dates. A day counts only if you completed a task or a focus session on it. Visiting the site does not count. If you have not studied yet today, your streak stays alive until the day ends.
- **Sample data** is added on first launch only so every page has something to show. Open **Settings > Clear all data** to remove it. It will not come back.
- **Timer accuracy**: when you press Start, the app saves the exact end timestamp and each tick calculates the time left from the clock. A background tab cannot make it drift.
- **Safe rendering**: user text is always inserted with `textContent`, never `innerHTML`.
- **Storage errors**: if LocalStorage is blocked, the app keeps working in memory and shows an error toast.

## Testing checklist

1. Open the dashboard. You should see sample data, a 5 day streak and a few unlocked badges.
2. Planner: add a task with an end time before its start time. You should see an error. Add a valid task, edit it, complete it, delete it (confirmation appears).
3. Complete a task on the dashboard and watch the stats, ring and weekly bars update.
4. Focus: set Focus to 1 minute, press Start, let it finish. A sound plays, a session is saved, the timer switches to a break.
5. Progress: charts and history include the new session. Switch theme and the charts recolor.
6. Refresh the page. Everything is still there.
7. Settings: change the daily goal, export JSON and CSV, then clear all data.
8. Resize the window below 900px to check the mobile menu.

## Customising

- Colors live at the top of `css/style.css` (`:root`). The dark theme overrides are right below.
- Badge rules live in the `DEFS` array in `js/achievements.js`.
- Quotes on the dashboard live in the `QUOTES` array in `js/dashboard.js`.
