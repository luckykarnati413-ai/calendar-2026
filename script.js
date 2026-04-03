/* ============================================================
   script.js – Calendar 2026 + Events System
   ============================================================ */

'use strict';

// ── Constants ──────────────────────────────────────────────
const YEAR = 2026;
const MONTHS = [
  'January','February','March','April',
  'May','June','July','August',
  'September','October','November','December'
];
const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS_SHORT = ['S','M','T','W','T','F','S'];
const DAYS_FULL  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const DAY_NAMES  = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const LS_KEY     = 'cal2026_events';

// ── State ──────────────────────────────────────────────────
let selectedDay   = null;   // { month, day }
let detailMonth   = null;   // 0–11
let events        = [];     // array of event objects
let countdownTimerId = null; // setInterval ID for live countdowns

// ── Event object shape:
//    { id, month (0-11), day, year(2026), title, emoji, time, note, color }

// ── Helpers ────────────────────────────────────────────────
function daysInMonth(month, year) {
  return new Date(year, month + 1, 0).getDate();
}
function firstDayOfMonth(month, year) {
  return new Date(year, month, 1).getDay();
}
function getNow() { return new Date(); }
function isToday(month, day) {
  const n = getNow();
  return n.getFullYear() === YEAR && n.getMonth() === month && n.getDate() === day;
}
function isCurrentMonth(month) {
  const n = getNow();
  return n.getFullYear() === YEAR && n.getMonth() === month;
}
function ordinal(n) {
  const s = ['th','st','nd','rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ── Event Date helpers ─────────────────────────────────────
function eventDateObj(ev, useTime = false) {
  const d = new Date(YEAR, ev.month, ev.day);
  if (useTime && ev.time) {
    const [h, m] = ev.time.split(':').map(Number);
    d.setHours(h, m, 0, 0);
  } else {
    d.setHours(23, 59, 59, 999);  // end of day if no time
  }
  return d;
}

function countdownInfo(ev) {
  const now     = getNow();
  const target  = eventDateObj(ev, !!ev.time);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const evStart    = new Date(YEAR, ev.month, ev.day);
  const dayDiff    = Math.round((evStart - todayStart) / 86400000);
  const totalMs    = target - now;

  if (dayDiff > 0) {
    return { status: 'future', days: dayDiff, ms: totalMs };
  } else if (dayDiff === 0) {
    return { status: 'today', ms: totalMs > 0 ? totalMs : 0 };
  } else {
    return { status: 'past', days: Math.abs(dayDiff) };
  }
}

function formatLiveCountdown(ms) {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

// ── LocalStorage ───────────────────────────────────────────
function loadEvents() {
  try {
    events = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
  } catch { events = []; }
}
function saveEvents() {
  localStorage.setItem(LS_KEY, JSON.stringify(events));
}

function getEventsForDay(month, day) {
  return events.filter(e => e.month === month && e.day === day);
}

// ── Live Clock ─────────────────────────────────────────────
function updateClock() {
  const now = getNow();
  const h = String(now.getHours()).padStart(2,'0');
  const m = String(now.getMinutes()).padStart(2,'0');
  const s = String(now.getSeconds()).padStart(2,'0');
  const dow = DAY_NAMES[now.getDay()];
  const dom = ordinal(now.getDate());
  const mon = MONTHS[now.getMonth()];
  const yr  = now.getFullYear();
  const timeEl = document.getElementById('clock-time');
  const dateEl = document.getElementById('clock-date');
  if (timeEl) timeEl.textContent = `${h}:${m}:${s}`;
  if (dateEl) dateEl.innerHTML   = `<span>${dow}</span>, ${dom} ${mon} ${yr}`;
}

// ── Stats ──────────────────────────────────────────────────
function getDayOfYear(date) {
  return Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
}
function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}
function updateStats() {
  const now = getNow();
  const el1 = document.getElementById('stat-day');
  const el2 = document.getElementById('stat-week');
  const el3 = document.getElementById('stat-left');
  const endOfYear    = new Date(YEAR, 11, 31);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft     = Math.round((endOfYear - startOfToday) / 86400000);
  if (el1) el1.textContent = getDayOfYear(now);
  if (el2) el2.textContent = getWeekNumber(now);
  if (el3) el3.textContent = daysLeft >= 0 ? daysLeft : '–';
}

// ── Nav Badge ──────────────────────────────────────────────
function updateNavBadge() {
  const badge = document.getElementById('nav-events-badge');
  if (!badge) return;
  const upcoming = events.filter(e => {
    const info = countdownInfo(e);
    return info.status !== 'past';
  });
  if (upcoming.length > 0) {
    badge.textContent = upcoming.length;
    badge.style.display = 'flex';
  } else {
    badge.style.display = 'none';
  }
}

// ── Upcoming Events Strip (home page) ─────────────────────
function renderUpcomingStrip() {
  const strip  = document.getElementById('upcoming-strip');
  const scroll = document.getElementById('upcoming-strip-scroll');
  if (!strip || !scroll) return;

  // Only show upcoming + today events, sorted nearest first
  const upcoming = events
    .filter(e => countdownInfo(e).status !== 'past')
    .sort((a, b) => new Date(YEAR, a.month, a.day) - new Date(YEAR, b.month, b.day));

  if (upcoming.length === 0) {
    strip.style.display = 'none';
    return;
  }

  strip.style.display = 'block';

  scroll.innerHTML = upcoming.map(ev => {
    const info    = countdownInfo(ev);
    const isToday = info.status === 'today';
    const isUrgent = info.status === 'future' && info.days <= 3;

    let cardClass = 'upcoming-card';
    if (isToday)  cardClass += ' is-today';
    else if (isUrgent) cardClass += ' is-urgent';

    // Date label e.g. "15 Apr"
    const dateLabel = `${ev.day} ${MONTHS_SHORT[ev.month]}`;

    // Countdown display
    let numHtml = '';
    let unitHtml = '';
    if (isToday) {
      const live = ev.time ? formatLiveCountdown(info.ms) : 'TODAY';
      numHtml  = `<span class="upcoming-card-num" data-strip-id="${ev.id}">${live}</span>`;
      unitHtml = ev.time ? 'left' : '🎉';
    } else if (info.status === 'future') {
      numHtml  = `<span class="upcoming-card-num" data-strip-id="${ev.id}" data-strip-type="days">${info.days}</span>`;
      unitHtml = info.days === 1 ? 'day left' : 'days left';
    }

    return `
      <div class="${cardClass}"
           data-event-id="${ev.id}"
           style="--ev-color:${ev.color || '#6c63ff'}"
           role="button" tabindex="0"
           aria-label="${escHtml(ev.title)}, ${dateLabel}">
        <div class="upcoming-card-top">
          <span class="upcoming-card-emoji">${ev.emoji || '📌'}</span>
          <span class="upcoming-card-date">${dateLabel}</span>
        </div>
        <div class="upcoming-card-title">${escHtml(ev.title)}</div>
        <div class="upcoming-card-countdown">
          ${numHtml}
          <span class="upcoming-card-unit">${unitHtml}</span>
        </div>
      </div>`;
  }).join('');

  // Tap a strip card → open that month and select the day
  scroll.querySelectorAll('.upcoming-card').forEach(card => {
    const handler = () => {
      const evId = card.dataset.eventId;
      const ev   = events.find(e => e.id === evId);
      if (!ev) return;
      openDetail(ev.month);
      // After animation, select the day
      setTimeout(() => {
        const cell = document.querySelector(
          `.day-cell[data-month="${ev.month}"][data-day="${ev.day}"]`
        );
        if (cell) selectDay(cell);
      }, 380);
    };
    card.addEventListener('click', handler);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') handler();
    });
  });
}

// ── Build Mini Calendar ────────────────────────────────────
function buildMiniCalendar(month) {
  const totalDays = daysInMonth(month, YEAR);
  const firstDay  = firstDayOfMonth(month, YEAR);
  const now       = getNow();
  const todayMonth = now.getMonth();
  const todayDay   = now.getDate();
  const eventDays  = new Set(events.filter(e => e.month === month).map(e => e.day));

  let html = `<div class="mini-days-header">`;
  DAYS_SHORT.forEach(d => { html += `<div class="mini-day-label">${d}</div>`; });
  html += `</div><div class="mini-days">`;

  for (let i = 0; i < firstDay; i++) {
    html += `<div class="mini-day empty"></div>`;
  }
  for (let d = 1; d <= totalDays; d++) {
    const dayOfWeek = (firstDay + d - 1) % 7;
    const isT   = (month === todayMonth && d === todayDay && YEAR === now.getFullYear());
    const isSun = dayOfWeek === 0;
    const hasEv = eventDays.has(d);
    let cls = 'mini-day';
    if (isT)   cls += ' today';
    else if (isSun) cls += ' sunday';
    if (hasEv && !isT) cls += ' has-event';
    html += `<div class="${cls}">${d}</div>`;
  }
  html += `</div>`;
  return html;
}

// ── Render Month Grid ──────────────────────────────────────
function renderMonthGrid() {
  const grid = document.getElementById('month-grid');
  if (!grid) return;
  grid.innerHTML = '';

  MONTHS.forEach((name, idx) => {
    const card = document.createElement('div');
    card.className = 'month-card' + (isCurrentMonth(idx) ? ' is-current' : '');
    card.setAttribute('data-month', idx);
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Open ${name} 2026`);

    const monthEvCount = events.filter(e => e.month === idx).length;
    const countBadge   = monthEvCount > 0
      ? `<span class="month-event-count">${monthEvCount} 🔔</span>`
      : '';

    card.innerHTML = `
      <div class="month-name">
        <span>${name}${countBadge}</span>
        ${isCurrentMonth(idx) ? '<span class="month-current-badge">NOW</span>' : ''}
      </div>
      <div class="mini-grid">${buildMiniCalendar(idx)}</div>
    `;
    card.addEventListener('click', () => openDetail(idx));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') openDetail(idx);
    });
    grid.appendChild(card);
  });
}

// ── Build Full Month Calendar ──────────────────────────────
function buildFullCalendar(month) {
  const totalDays = daysInMonth(month, YEAR);
  const firstDay  = firstDayOfMonth(month, YEAR);

  let html = `<div class="weekday-labels">`;
  DAYS_FULL.forEach((d, i) => {
    html += `<div class="weekday-label${i === 0 ? ' sun' : ''}">${d}</div>`;
  });
  html += `</div><div class="days-grid" id="days-grid">`;

  for (let i = 0; i < firstDay; i++) {
    html += `<div class="day-cell empty" aria-hidden="true"></div>`;
  }
  for (let d = 1; d <= totalDays; d++) {
    const dayOfWeek = (firstDay + d - 1) % 7;
    const isT   = isToday(month, d);
    const isSun = dayOfWeek === 0;
    const dayEvs = getEventsForDay(month, d);

    // Event dots (up to 3)
    const dots = dayEvs.slice(0, 3).map(ev =>
      `<span class="event-dot" style="background:${ev.color || '#6c63ff'};"></span>`
    ).join('');

    let cls = 'day-cell';
    if (isT)  cls += ' today';
    if (isSun) cls += ' sunday';

    html += `
      <div class="${cls}"
           data-day="${d}"
           data-month="${month}"
           role="button"
           tabindex="0"
           aria-label="${DAYS_FULL[dayOfWeek]} ${d} ${MONTHS[month]} 2026${isT ? ' (Today)' : ''}">
        <span class="day-num">${d}</span>
        ${dots ? `<div class="day-events-dots">${dots}</div>` : ''}
      </div>`;
  }
  html += `</div>`;
  return html;
}

// ── Open Detail View ───────────────────────────────────────
function openDetail(month) {
  detailMonth = month;
  selectedDay = null;

  const view    = document.getElementById('detail-view');
  const nameEl  = document.getElementById('detail-month-name');
  const calEl   = document.getElementById('full-calendar');
  const infoEl  = document.getElementById('selected-info');
  const listEl  = document.getElementById('day-events-list');

  if (!view) return;

  nameEl.textContent = MONTHS[month];
  calEl.innerHTML    = buildFullCalendar(month);

  // Add "+" button in header if not already there
  let addBtn = document.getElementById('header-add-btn');
  if (!addBtn) {
    const header = document.querySelector('.detail-header');
    addBtn = document.createElement('button');
    addBtn.id = 'header-add-btn';
    addBtn.className = 'add-event-btn';
    addBtn.title = 'Add event to this month';
    addBtn.innerHTML = '+';
    addBtn.addEventListener('click', () => {
      const day = selectedDay ? selectedDay.day : 1;
      openEventModal(detailMonth, day);
    });
    header.appendChild(addBtn);
  }

  if (infoEl) infoEl.style.display = 'none';
  if (listEl) listEl.style.display = 'none';

  view.classList.add('active');
  document.body.style.overflow = 'hidden';

  // Attach day click events
  calEl.querySelectorAll('.day-cell:not(.empty)').forEach(cell => {
    cell.addEventListener('click', () => selectDay(cell));
    cell.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') selectDay(cell);
    });
  });
}

// ── Close Detail View ──────────────────────────────────────
function closeDetail() {
  const view = document.getElementById('detail-view');
  if (!view) return;
  view.classList.remove('active');
  document.body.style.overflow = '';
  detailMonth = null;
  selectedDay = null;
}

// ── Select a Day ───────────────────────────────────────────
function selectDay(cell) {
  const month   = parseInt(cell.dataset.month, 10);
  const day     = parseInt(cell.dataset.day,   10);
  const calEl   = document.getElementById('full-calendar');
  const infoEl  = document.getElementById('selected-info');
  const listEl  = document.getElementById('day-events-list');

  calEl.querySelectorAll('.day-cell.selected').forEach(c => c.classList.remove('selected'));
  if (!isToday(month, day)) cell.classList.add('selected');

  selectedDay = { month, day };

  const dow = (firstDayOfMonth(month, YEAR) + day - 1) % 7;
  const now  = getNow();
  const target = new Date(YEAR, month, day);
  const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target - today0) / 86400000);
  let relLabel = '';
  if (diffDays === 0)  relLabel = '🎯 Today';
  else if (diffDays > 0) relLabel = `⏳ ${diffDays} day${diffDays>1?'s':''} from today`;
  else                 relLabel = `📅 ${Math.abs(diffDays)} day${Math.abs(diffDays)>1?'s':''} ago`;

  if (infoEl) {
    infoEl.style.display = 'block';
    infoEl.innerHTML = `
      <div class="selected-info-title">Selected Date</div>
      <div class="selected-info-date">
        ${DAY_NAMES[dow]}, ${ordinal(day)} ${MONTHS[month]} ${YEAR}
      </div>
      <div class="selected-info-sub">${relLabel}</div>
    `;
  }

  renderDayEventsList(month, day);
}

// ── Render Events Under Selected Day ──────────────────────
function renderDayEventsList(month, day) {
  const listEl = document.getElementById('day-events-list');
  if (!listEl) return;

  const dayEvs = getEventsForDay(month, day);
  listEl.style.display = 'block';

  const dow    = (firstDayOfMonth(month, YEAR) + day - 1) % 7;
  const dayStr = `${DAY_NAMES[dow]}, ${ordinal(day)} ${MONTHS[month]}`;

  let html = `
    <div class="day-events-header">
      <span class="day-events-title">Events on ${dayStr}</span>
      <button class="day-add-event-btn" id="day-add-ev-btn">+ Add Event</button>
    </div>`;

  if (dayEvs.length === 0) {
    html += `
      <div class="day-events-empty">
        <div class="empty-icon">📭</div>
        No events yet. Tap <strong>+ Add Event</strong> to create one!
      </div>`;
  } else {
    dayEvs.forEach(ev => {
      const info = countdownInfo(ev);
      let cdHtml = '';
      if (info.status === 'future') {
        cdHtml = `<div class="event-countdown">
          <div class="event-countdown-value">${info.days}</div>
          <div class="event-countdown-label">day${info.days>1?'s':''} left</div>
        </div>`;
      } else if (info.status === 'today') {
        const liveStr = ev.time ? formatLiveCountdown(info.ms) : 'TODAY!';
        cdHtml = `<div class="event-countdown today-event">
          <div class="event-countdown-value" data-event-id="${ev.id}">${liveStr}</div>
          <div class="event-countdown-label">${ev.time ? 'remaining' : '🎉 today'}</div>
        </div>`;
      } else {
        cdHtml = `<div class="event-countdown past">
          <div class="event-countdown-value">-${info.days}</div>
          <div class="event-countdown-label">day${info.days>1?'s':''} ago</div>
        </div>`;
      }

      const timePart = ev.time ? ` · ${ev.time}` : '';
      const notePart = ev.note
        ? `<div class="event-item-note">${escHtml(ev.note)}</div>` : '';

      html += `
        <div class="event-item" data-event-id="${ev.id}" style="--event-color:${ev.color || '#6c63ff'}">
          <div class="event-item-emoji">${ev.emoji || '📌'}</div>
          <div class="event-item-body">
            <div class="event-item-title">${escHtml(ev.title)}</div>
            <div class="event-item-meta">${DAY_NAMES[dow]}, ${ordinal(day)} ${MONTHS[month]}${timePart}</div>
            ${notePart}
          </div>
          ${cdHtml}
        </div>`;
    });
  }

  listEl.innerHTML = html;

  // Add event button
  listEl.querySelector('#day-add-ev-btn')?.addEventListener('click', () => {
    openEventModal(month, day);
  });

  // Click on event item → edit
  listEl.querySelectorAll('.event-item').forEach(item => {
    item.addEventListener('click', () => {
      const evId = item.dataset.eventId;
      const ev = events.find(e => e.id === evId);
      if (ev) openEventModal(ev.month, ev.day, ev);
    });
  });
}

// ── Open/Close Events Panel ────────────────────────────────
function openEventsPanel() {
  const panel    = document.getElementById('events-panel');
  const backdrop = document.getElementById('panel-backdrop');
  if (!panel) return;
  renderEventsPanel();
  panel.classList.add('open');
  if (backdrop) backdrop.classList.add('visible');
  startCountdownTimer();
}

function closeEventsPanel() {
  const panel    = document.getElementById('events-panel');
  const backdrop = document.getElementById('panel-backdrop');
  if (panel)    panel.classList.remove('open');
  if (backdrop) backdrop.classList.remove('visible');
  stopCountdownTimer();
}

// ── Render Events Panel ────────────────────────────────────
function renderEventsPanel() {
  const body = document.getElementById('events-panel-body');
  if (!body) return;

  if (events.length === 0) {
    body.innerHTML = `
      <div class="panel-empty">
        <div class="panel-empty-icon">🗓️</div>
        <p>No events yet!<br>Open a month, select a day, and tap <strong>+ Add Event</strong>.</p>
      </div>`;
    return;
  }

  // Sort events by date
  const sorted = [...events].sort((a, b) => {
    const da = new Date(YEAR, a.month, a.day);
    const db = new Date(YEAR, b.month, b.day);
    return da - db;
  });

  const upcoming  = sorted.filter(e => countdownInfo(e).status !== 'past');
  const past      = sorted.filter(e => countdownInfo(e).status === 'past').reverse();

  let html = '';

  if (upcoming.length > 0) {
    html += `<div class="panel-section-label">⏰ Upcoming</div>`;
    upcoming.forEach(ev => { html += buildPanelCard(ev); });
  }

  if (past.length > 0) {
    html += `<div class="panel-section-label">📂 Past Events</div>`;
    past.forEach(ev => { html += buildPanelCard(ev, true); });
  }

  body.innerHTML = html;

  // Bind click → edit
  body.querySelectorAll('.panel-event-card').forEach(card => {
    card.addEventListener('click', () => {
      const evId = card.dataset.eventId;
      const ev = events.find(e => e.id === evId);
      if (ev) {
        closeEventsPanel();
        openDetail(ev.month);
        setTimeout(() => {
          openEventModal(ev.month, ev.day, ev);
        }, 350);
      }
    });
  });
}

function buildPanelCard(ev, isPast = false) {
  const info    = countdownInfo(ev);
  const dateStr = `${ordinal(ev.day)} ${MONTHS_SHORT[ev.month]} 2026${ev.time ? ' · ' + ev.time : ''}`;

  let countdownHtml = '';
  if (info.status === 'future') {
    countdownHtml = `
      <div class="panel-countdown">
        <div class="panel-countdown-big" data-event-id="${ev.id}" data-type="days">${info.days}</div>
        <div class="panel-countdown-unit">day${info.days>1?'s':''} left</div>
        ${ev.time ? `<div class="panel-countdown-live" data-event-id="${ev.id}" data-type="hms">${formatLiveCountdown(info.ms)}</div>` : ''}
      </div>`;
  } else if (info.status === 'today') {
    const liveStr = ev.time ? formatLiveCountdown(info.ms) : '🎉';
    countdownHtml = `
      <div class="panel-countdown is-today">
        <div class="panel-countdown-big" data-event-id="${ev.id}" data-type="today">${liveStr}</div>
        <div class="panel-countdown-unit">${ev.time ? 'remaining' : 'TODAY!'}</div>
      </div>`;
  } else {
    countdownHtml = `
      <div class="panel-countdown is-past">
        <div class="panel-countdown-big">-${info.days}</div>
        <div class="panel-countdown-unit">day${info.days>1?'s':''} ago</div>
      </div>`;
  }

  return `
    <div class="panel-event-card" data-event-id="${ev.id}" style="--event-color:${ev.color || '#6c63ff'}">
      <div class="panel-event-top">
        <div class="panel-event-left">
          <div class="panel-event-emoji">${ev.emoji || '📌'}</div>
          <div class="panel-event-info">
            <div class="panel-event-title">${escHtml(ev.title)}</div>
            <div class="panel-event-date">${dateStr}</div>
          </div>
        </div>
        ${countdownHtml}
      </div>
    </div>`;
}

// ── Live Countdown Timer ──────────────────────────────────
function startCountdownTimer() {
  stopCountdownTimer();
  countdownTimerId = setInterval(tickCountdowns, 1000);
}

function stopCountdownTimer() {
  if (countdownTimerId) {
    clearInterval(countdownTimerId);
    countdownTimerId = null;
  }
}

function tickCountdowns() {
  // Update panel countdown displays
  document.querySelectorAll('[data-type="hms"], [data-type="today"], [data-type="days"]').forEach(el => {
    const evId = el.dataset.eventId;
    const type = el.dataset.type;
    const ev   = events.find(e => e.id === evId);
    if (!ev) return;
    const info = countdownInfo(ev);

    if (type === 'hms' && info.status === 'future') {
      el.textContent = formatLiveCountdown(info.ms);
    } else if (type === 'today' && info.status === 'today') {
      el.textContent = ev.time ? formatLiveCountdown(info.ms) : '🎉';
    } else if (type === 'days' && info.status === 'future') {
      el.textContent = info.days;
    }
  });

  // Update day events list countdowns
  document.querySelectorAll('.event-countdown-value[data-event-id]').forEach(el => {
    const evId = el.dataset.eventId;
    const ev   = events.find(e => e.id === evId);
    if (!ev) return;
    const info = countdownInfo(ev);
    if (info.status === 'today') {
      el.textContent = ev.time ? formatLiveCountdown(info.ms) : 'TODAY!';
    }
  });

  // Update upcoming strip cards
  document.querySelectorAll('[data-strip-id]').forEach(el => {
    const evId = el.dataset.stripId;
    const type = el.dataset.stripType;   // 'days' or undefined (= today/hms)
    const ev   = events.find(e => e.id === evId);
    if (!ev) return;
    const info = countdownInfo(ev);
    if (info.status === 'today') {
      el.textContent = ev.time ? formatLiveCountdown(info.ms) : 'TODAY';
    } else if (type === 'days' && info.status === 'future') {
      el.textContent = info.days;
    }
  });
}

// ── Event Modal ────────────────────────────────────────────
let modalMonth = null;
let modalDay   = null;
let selectedEmoji = '📌';
let selectedColor = '#6c63ff';
let editingEventId = null;

function openEventModal(month, day, ev = null) {
  modalMonth = month;
  modalDay   = day;
  editingEventId = ev ? ev.id : null;

  const overlay   = document.getElementById('event-modal-overlay');
  const titleEl   = document.getElementById('event-modal-title');
  const dateChip  = document.getElementById('event-modal-date-chip');
  const titleIn   = document.getElementById('event-title');
  const timeIn    = document.getElementById('event-time');
  const noteIn    = document.getElementById('event-note');
  const hiddenId  = document.getElementById('event-id');
  const deleteBtn = document.getElementById('event-delete-btn');

  const dow = (firstDayOfMonth(month, YEAR) + day - 1) % 7;
  dateChip.textContent = `${DAY_NAMES[dow]}, ${ordinal(day)} ${MONTHS[month]} ${YEAR}`;

  if (ev) {
    // Edit mode
    titleEl.textContent = 'Edit Event';
    titleIn.value  = ev.title;
    timeIn.value   = ev.time || '';
    noteIn.value   = ev.note || '';
    hiddenId.value = ev.id;
    deleteBtn.style.display = 'inline-flex';
    setSelectedEmoji(ev.emoji || '📌');
    setSelectedColor(ev.color || '#6c63ff');
  } else {
    // Add mode
    titleEl.textContent = 'Add Event';
    titleIn.value  = '';
    timeIn.value   = '';
    noteIn.value   = '';
    hiddenId.value = '';
    deleteBtn.style.display = 'none';
    setSelectedEmoji('📌');
    setSelectedColor('#6c63ff');
  }

  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
  setTimeout(() => titleIn.focus(), 400);
}

function closeEventModal() {
  const overlay = document.getElementById('event-modal-overlay');
  overlay.classList.remove('open');
  document.body.style.overflow = '';
  modalMonth = null;
  modalDay   = null;
  editingEventId = null;
}

function setSelectedEmoji(emoji) {
  selectedEmoji = emoji;
  document.querySelectorAll('.emoji-opt').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.emoji === emoji);
  });
}

function setSelectedColor(color) {
  selectedColor = color;
  document.querySelectorAll('.color-opt').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.color === color);
  });
}

function saveEvent(e) {
  e.preventDefault();
  const title = document.getElementById('event-title').value.trim();
  if (!title) {
    document.getElementById('event-title').focus();
    return;
  }
  const time  = document.getElementById('event-time').value;
  const note  = document.getElementById('event-note').value.trim();

  if (editingEventId) {
    // Update existing
    const idx = events.findIndex(e => e.id === editingEventId);
    if (idx !== -1) {
      events[idx] = { ...events[idx], title, time, note, emoji: selectedEmoji, color: selectedColor };
    }
  } else {
    // Create new
    events.push({
      id: uid(),
      month: modalMonth,
      day: modalDay,
      year: YEAR,
      title,
      time,
      note,
      emoji: selectedEmoji,
      color: selectedColor
    });
  }

  saveEvents();
  closeEventModal();
  afterEventsChange();
}

function deleteEvent() {
  if (!editingEventId) return;
  events = events.filter(e => e.id !== editingEventId);
  saveEvents();
  closeEventModal();
  afterEventsChange();
}

function afterEventsChange() {
  // Re-render everything
  renderMonthGrid();
  updateNavBadge();
  renderUpcomingStrip();          // ← refresh home page strip

  if (detailMonth !== null) {
    const calEl = document.getElementById('full-calendar');
    if (calEl) calEl.innerHTML = buildFullCalendar(detailMonth);
    // Re-attach click events
    calEl.querySelectorAll('.day-cell:not(.empty)').forEach(cell => {
      cell.addEventListener('click', () => selectDay(cell));
      cell.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' || ev.key === ' ') selectDay(cell);
      });
    });
    // Re-render day list if a day was selected
    if (selectedDay) {
      renderDayEventsList(selectedDay.month, selectedDay.day);
    }
  }
}

// ── Utility: HTML escape ───────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── PWA Install Prompt ─────────────────────────────────────
let deferredPrompt = null;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  const banner = document.getElementById('install-banner');
  if (banner) banner.classList.add('visible');
});

window.addEventListener('appinstalled', () => {
  const banner = document.getElementById('install-banner');
  if (banner) banner.classList.remove('visible');
  deferredPrompt = null;
});

function triggerInstall() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  deferredPrompt.userChoice.then(() => {
    deferredPrompt = null;
    const banner = document.getElementById('install-banner');
    if (banner) banner.classList.remove('visible');
  });
}

// ── Service Worker ─────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// ── Init ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadEvents();

  // Clock & stats
  updateClock();
  setInterval(updateClock, 1000);
  updateStats();
  setInterval(updateStats, 60000);

  // Render calendar
  renderMonthGrid();
  updateNavBadge();
  renderUpcomingStrip();          // show strip if events already saved

  // "See all →" opens events panel
  document.getElementById('upcoming-see-all')?.addEventListener('click', openEventsPanel);

  // Keep strip countdowns ticking every second (always, not just while panel open)
  setInterval(tickCountdowns, 1000);

  // Create backdrop for events panel
  const backdrop = document.createElement('div');
  backdrop.id = 'panel-backdrop';
  backdrop.className = 'panel-backdrop';
  backdrop.addEventListener('click', closeEventsPanel);
  document.body.appendChild(backdrop);

  // Scroll to current month
  const now = getNow();
  if (now.getFullYear() === YEAR) {
    setTimeout(() => {
      const cur = document.querySelector('.month-card.is-current');
      if (cur) cur.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 600);
  }

  // Back button
  document.getElementById('back-btn')?.addEventListener('click', closeDetail);

  // Bottom nav
  document.getElementById('nav-home')?.addEventListener('click', () => {
    closeDetail();
    closeEventsPanel();
  });
  document.getElementById('nav-today')?.addEventListener('click', () => {
    const now = getNow();
    if (now.getFullYear() === YEAR) {
      closeEventsPanel();
      openDetail(now.getMonth());
    }
  });
  document.getElementById('nav-events')?.addEventListener('click', () => {
    openEventsPanel();
  });

  // Events panel close
  document.getElementById('events-panel-close')?.addEventListener('click', closeEventsPanel);

  // Event modal close
  document.getElementById('event-modal-close')?.addEventListener('click', closeEventModal);
  document.getElementById('event-modal-overlay')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeEventModal();
  });

  // Event form submit
  document.getElementById('event-form')?.addEventListener('submit', saveEvent);

  // Delete button
  document.getElementById('event-delete-btn')?.addEventListener('click', deleteEvent);

  // Emoji picker
  document.getElementById('emoji-picker')?.addEventListener('click', e => {
    const btn = e.target.closest('.emoji-opt');
    if (btn) setSelectedEmoji(btn.dataset.emoji);
  });

  // Color picker
  document.getElementById('color-picker')?.addEventListener('click', e => {
    const btn = e.target.closest('.color-opt');
    if (btn) setSelectedColor(btn.dataset.color);
  });

  // Install banner
  document.getElementById('install-btn')?.addEventListener('click', triggerInstall);
  document.getElementById('install-dismiss')?.addEventListener('click', () => {
    document.getElementById('install-banner')?.classList.remove('visible');
  });

  // Swipe down to close detail
  const detailView = document.getElementById('detail-view');
  if (detailView) {
    let startY = 0;
    detailView.addEventListener('touchstart', e => { startY = e.touches[0].clientY; }, { passive: true });
    detailView.addEventListener('touchend', e => {
      const diff = e.changedTouches[0].clientY - startY;
      if (diff > 80 && detailView.scrollTop === 0) closeDetail();
    }, { passive: true });
  }

  // Keyboard Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeEventModal();
      closeEventsPanel();
      closeDetail();
    }
  });
});
