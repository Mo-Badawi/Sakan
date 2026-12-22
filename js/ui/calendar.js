// Date-range calendar tied to real availability.
//
// Ranges use hotel semantics: check_out is exclusive, so a booked range 3→5
// occupies the nights of the 3rd and 4th, and the 5th is still a valid check-out
// AND a valid check-in for someone else.
//
// mode 'guest': selects check-in/check-out; unavailable nights can't be crossed.
// mode 'owner': selects any future range (to close dates); shows booked/blocked.
import { html, render } from '../lib/html.js';
import { icon } from './icons.js';
import { addDays, fmtMonth, isoDate, parseDate, today } from '../lib/format.js';
import { t } from '../lib/i18n.js';

// Week starts on Saturday, as in Palestine, in both languages.
const DOW = t(['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'], ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);

export function createCalendar(host, {
  ranges = [],         // [{ start_date, end_date, kind: 'booked' | 'blocked' }]
  start = null,
  end = null,
  mode = 'guest',
  minNights = 1,
  legend = true,       // false hides the booked/closed key (search picker)
  onChange = () => {},
} = {}) {
  const t0 = today();
  let first = start ? parseDate(start) : new Date();
  first = new Date(first.getFullYear(), first.getMonth(), 1);
  const state = { start, end, ranges };

  const nightKind = (iso) => {
    for (const r of state.ranges) if (iso >= r.start_date && iso < r.end_date) return r.kind;
    return null;
  };
  const nightsFree = (a, b) => {
    for (let d = a; d < b; d = addDays(d, 1)) if (nightKind(d)) return false;
    return true;
  };

  function dayState(iso) {
    const past = iso < t0;
    const kind = nightKind(iso);
    let disabled = past;
    if (mode === 'guest' && !past) {
      if (state.start && !state.end && iso > state.start) {
        // choosing a check-out: every night in between must be free
        disabled = !nightsFree(state.start, iso);
      } else {
        disabled = !!kind; // choosing a check-in: that night must be free
      }
    }
    const cls = [];
    if (kind) cls.push(kind);
    if (iso === t0) cls.push('today');
    if (state.start && iso === state.start) cls.push('range-start');
    if (state.end && iso === state.end) cls.push('range-end');
    if (state.start && state.end && iso > state.start && iso < state.end) cls.push('in-range');
    return { disabled, cls: cls.join(' '), kind };
  }

  function month(date) {
    const y = date.getFullYear();
    const m = date.getMonth();
    const days = new Date(y, m + 1, 0).getDate();
    const lead = (new Date(y, m, 1).getDay() + 1) % 7; // Saturday = 0
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(html`<span></span>`);
    for (let d = 1; d <= days; d++) {
      const iso = isoDate(new Date(y, m, d));
      const s = dayState(iso);
      const label = `${d} ${fmtMonth(date)}${s.kind === 'booked' ? ` – ${t('محجوز', 'booked')}` : s.kind === 'blocked' ? ` – ${t('مغلق', 'closed')}` : ''}`;
      cells.push(html`<button type="button" class="cal-day ${s.cls}" data-date="${iso}" ${s.disabled ? 'disabled' : ''}
        aria-label="${label}" aria-pressed="${iso === state.start || iso === state.end}">${d}</button>`);
    }
    return html`
      <div>
        <div class="cal-month-title">${fmtMonth(date)}</div>
        <div class="cal-grid" role="grid">
          ${DOW.map((d) => html`<span class="cal-dow">${d}</span>`)}
          ${cells}
        </div>
      </div>`;
  }

  function draw() {
    const second = new Date(first.getFullYear(), first.getMonth() + 1, 1);
    const atStart = first <= new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    render(host, html`
      <div class="calendar">
        <div class="cal-head">
          <button type="button" class="icon-btn" data-nav="-1" ${atStart ? 'disabled' : ''} aria-label="${t('الشهر السابق', 'Previous month')}">${icon('chevronRight')}</button>
          <strong>${state.start && !state.end
            ? (mode === 'guest' ? t('اختر تاريخ المغادرة', 'Pick your check-out date') : t('اختر نهاية الفترة', 'Pick the end date'))
            : (mode === 'guest' ? t('اختر تاريخ الوصول', 'Pick your check-in date') : t('اختر بداية الفترة', 'Pick the start date'))}</strong>
          <button type="button" class="icon-btn" data-nav="1" aria-label="${t('الشهر التالي', 'Next month')}">${icon('chevronLeft')}</button>
        </div>
        <div class="cal-months two">${month(first)}${month(second)}</div>
        ${legend ? html`<div class="cal-legend">
          <span><i style="background:var(--primary-fill)"></i>${t('اختيارك', 'Your dates')}</span>
          <span><i style="background:var(--red-pale);border:1px solid var(--red)"></i>${t('محجوز', 'Booked')}</span>
          <span><i style="background:repeating-linear-gradient(45deg,var(--surface) 0 3px,var(--skeleton-hi) 3px 6px)"></i>${t('مغلق', 'Closed')}</span>
        </div>` : ''}
      </div>`);
  }

  host.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      first = new Date(first.getFullYear(), first.getMonth() + Number(nav.dataset.nav), 1);
      return draw();
    }
    const btn = e.target.closest('.cal-day');
    if (!btn || btn.disabled) return;
    const iso = btn.dataset.date;
    if (!state.start || state.end || iso <= state.start) {
      if (mode === 'guest' && nightKind(iso)) return;
      state.start = iso;
      state.end = null;
    } else {
      state.end = iso;
    }
    draw();
    onChange({ start: state.start, end: state.end });
  });

  draw();
  return {
    get value() { return { start: state.start, end: state.end }; },
    set(startIso, endIso) { state.start = startIso; state.end = endIso; draw(); },
    setRanges(r) { state.ranges = r; draw(); },
    clear() { state.start = null; state.end = null; draw(); onChange({ start: null, end: null }); },
    minNights,
  };
}
