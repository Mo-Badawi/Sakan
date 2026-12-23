// Browse & search listings. Filters live in the URL so results are shareable.
import { html, render, $, $$ } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { empty, errorState } from '../ui/common.js';
import { listingCard } from '../ui/listing-card.js';
import { createCalendar } from '../ui/calendar.js';
import { search } from '../services/listings.js';
import { getUniversities } from '../services/meta.js';
import { favoriteIds, toggleFavorite } from '../services/favorites.js';
import { session } from '../lib/session.js';
import { errorMessage } from '../lib/errors.js';
import { t } from '../lib/i18n.js';
import { nameL } from '../lib/l10n.js';
import { AMENITIES, LISTING_TYPES, GENDERS, firstName, fmtRange, nightsBetween, nightsLabel, uniName, uniCity } from '../lib/format.js';
import { navigate, href } from '../lib/router.js';
import { toastError } from '../ui/toast.js';

const SORTS = {
  recommended: t('الأنسب', 'Best match'),
  price_asc: t('الأرخص', 'Lowest price'),
  price_desc: t('الأغلى', 'Highest price'),
  distance: t('الأقرب للجامعة', 'Closest to campus'),
  rating: t('الأعلى تقييماً', 'Top rated'),
  newest: t('الأحدث', 'Newest'),
};

const QUICK = [
  ['gender:female', t('للطالبات', 'Female students')],
  ['gender:male', t('للطلاب', 'Male students')],
  ...Object.entries(LISTING_TYPES).map(([k, v]) => [`type:${k}`, v]),
  ['am:wifi', t('واي فاي', 'Wi-Fi'), 'wifi'],
  ['am:private_bathroom', t('حمّام خاص', 'Own bathroom'), 'bath'],
];

export default async function home({ el, query }) {
  const f = {
    uni: query.uni || '', in: query.in || '', out: query.out || '', q: query.q || '',
    gender: query.gender || '', type: query.type || '', min: query.min || '', max: query.max || '',
    amenities: query.am ? query.am.split(',').filter((a) => a in AMENITIES) : [],
    sort: query.sort in SORTS ? query.sort : 'recommended',
  };
  const universities = await getUniversities();
  const name = nameL(firstName(session.profile?.full_name));
  const greeting = name ? t(`أهلاً ${name} 👋`, `Hi ${name} 👋`) : t('سكن قريب من جامعتك', 'A room near your university');

  render(el, html`
    <section class="hero">
      <h1>${greeting}</h1>
      <p>${t('احجز غرفة بالليلة أو بالأسبوع، وادفع فقط على الأيام التي تداوم فيها.',
             'Book a room by the night or the week, and pay only for the days you are on campus.')}</p>
      <form class="search-panel" id="search-form" role="search">
        <div class="field">
          <label for="f-uni">${t('الجامعة', 'University')}</label>
          <select id="f-uni" name="uni" class="select">
            <option value="">${t('كل الجامعات', 'All universities')}</option>
            ${universities.map((u) => html`<option value="${u.id}" ${String(u.id) === f.uni ? 'selected' : ''}>${uniName(u)} – ${uniCity(u)}</option>`)}
          </select>
        </div>
        <div class="field">
          <span class="label" id="when-label">${t('متى؟', 'When?')}</span>
          <button type="button" class="date-btn" data-action="dates" aria-labelledby="when-label when-value">
            ${icon('calendar')}<span id="when-value"></span>
          </button>
        </div>
        <button class="btn btn-accent btn-lg" type="submit">${icon('search')} ${t('ابحث', 'Search')}</button>
      </form>
    </section>

    <div class="toolbar">
      <div class="search-box">
        ${icon('search')}
        <label class="visually-hidden" for="f-q">${t('ابحث بالاسم أو المنطقة', 'Search by name or area')}</label>
        <input id="f-q" class="input" type="search" placeholder="${t('ابحث بالاسم أو المنطقة', 'Search by name or area')}" value="${f.q}">
      </div>
      <button type="button" class="btn btn-secondary" data-action="more-filters" id="filters-btn"></button>
    </div>
    <div class="chips chips-scroll" role="group" aria-label="${t('تصفية سريعة', 'Quick filters')}">
      ${QUICK.map(([key, label, ic]) => html`<button type="button" class="chip" data-chip="${key}" aria-pressed="false">${ic ? icon(ic, 'icon-sm') : ''}${label}</button>`)}
    </div>

    <div class="row-between results-head">
      <p class="results-meta mb-0" id="results-meta" aria-live="polite"></p>
      <button type="button" class="link-btn" data-action="clear" id="clear-btn" hidden>${t('مسح الكل', 'Clear all')}</button>
    </div>
    <div id="results"></div>

    ${!session.signedIn ? html`
      <section class="section card card-flat owner-cta">
        <div class="owner-cta-icon">${icon('key')}</div>
        <div>
          <h2 class="mb-1">${t('عندك غرفة أو شقة قرب جامعة؟', 'Have a room or apartment near a university?')}</h2>
          <p class="muted mb-0">${t('اعرضها على سكن مجاناً واربح من الأيام الفارغة. تدفع عمولة فقط عن الحجوزات المكتملة.',
                                    'List it on Sakan for free and earn from empty days. You only pay a commission on completed stays.')}</p>
        </div>
        <a class="btn btn-accent" href="#/owners">${t('أضف سكنك', 'List your place')}</a>
      </section>` : ''}
  `);

  const results = $('#results', el);
  let favs = new Set();
  if (session.is('student')) favs = await favoriteIds(session.user.id).catch(() => new Set());

  const datesValid = () => f.in && f.out && f.out > f.in;
  const extraFilters = () => (f.min ? 1 : 0) + (f.max ? 1 : 0) + (f.sort !== 'recommended' ? 1 : 0)
    + f.amenities.filter((a) => !QUICK.some(([k]) => k === `am:${a}`)).length;
  const anyFilter = () => !!(f.uni || datesValid() || f.q || f.gender || f.type || f.min || f.max || f.amenities.length || f.sort !== 'recommended');

  function syncControls() {
    $('#when-value', el).textContent = datesValid()
      ? `${fmtRange(f.in, f.out)} · ${nightsLabel(nightsBetween(f.in, f.out))}`
      : t('أي تاريخ', 'Any dates');
    const n = extraFilters();
    render($('#filters-btn', el), html`${icon('filter', 'icon-sm')} ${t('فلاتر', 'Filters')}${n ? html` <span class="count" dir="ltr">${n}</span>` : ''}`);
    $$('[data-chip]', el).forEach((c) => {
      const [key, val] = c.dataset.chip.split(':');
      c.setAttribute('aria-pressed', String(key === 'am' ? f.amenities.includes(val) : f[key] === val));
    });
    $('#clear-btn', el).hidden = !anyFilter();
  }

  const syncUrl = () => {
    const q = { uni: f.uni, in: f.in, out: f.out, q: f.q, gender: f.gender, type: f.type, min: f.min, max: f.max,
      am: f.amenities.join(','), sort: f.sort === 'recommended' ? '' : f.sort };
    history.replaceState(null, '', href('/', q));
  };

  const skeletons = () => html`<div class="grid grid-cards" aria-hidden="true">${[1, 2, 3].map(() => html`
    <div class="listing-card skeleton-card"><div class="cover skeleton"></div><div class="body">
      <div class="skeleton line"></div><div class="skeleton line short"></div></div></div>`)}</div>`;

  let seq = 0;
  async function load() {
    const mine = ++seq;
    render(results, skeletons());
    try {
      const dv = datesValid();
      const rows = await search({ ...f, in: dv ? f.in : '', out: dv ? f.out : '' });
      if (mine !== seq) return; // a newer search is on its way
      const meta = $('#results-meta', el);
      meta.textContent = rows.length
        ? (dv ? t(`${rows.length} سكن متاح في تواريخك`, `${rows.length} ${rows.length === 1 ? 'place' : 'places'} free on your dates`)
              : t(`${rows.length} سكن متاح`, `${rows.length} ${rows.length === 1 ? 'place' : 'places'} available`))
        : '';
      const carry = dv ? `?in=${f.in}&out=${f.out}` : '';
      render(results, rows.length
        ? html`<div class="grid grid-cards">${rows.map((l) => listingCard(l, { fav: session.is('student') ? favs.has(l.id) : null, query: carry }))}</div>`
        : empty({ title: t('لا توجد نتائج', 'No results'),
            body: t('جرّب تواريخ أخرى أو أزل بعض الفلاتر.', 'Try other dates or remove some filters.'), iconName: 'search',
            action: html`<button class="btn btn-secondary" data-action="clear">${t('مسح الفلاتر', 'Clear filters')}</button>` }));
    } catch (err) {
      if (mine === seq) render(results, errorState(errorMessage(err)));
    }
  }

  const apply = () => { syncControls(); syncUrl(); load(); };

  $('#search-form', el).addEventListener('submit', (e) => {
    e.preventDefault();
    f.uni = e.currentTarget.uni.value;
    apply();
    $('#results-meta', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#f-uni', el).addEventListener('change', (e) => { f.uni = e.target.value; apply(); });

  let timer;
  $('#f-q', el).addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => { f.q = e.target.value.trim(); apply(); }, 300);
  });

  el.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-chip]');
    if (chip) {
      const [key, val] = chip.dataset.chip.split(':');
      if (key === 'am') f.amenities = f.amenities.includes(val) ? f.amenities.filter((a) => a !== val) : [...f.amenities, val];
      else f[key] = f[key] === val ? '' : val;
      return apply();
    }
    const act = e.target.closest('[data-action]');
    if (!act) return;
    if (act.dataset.action === 'clear') return navigate('/');
    if (act.dataset.action === 'dates') return openDates(f, apply);
    if (act.dataset.action === 'more-filters') return openFilters(f, apply);
    if (act.dataset.action === 'fav') {
      e.preventDefault();
      if (!session.signedIn) return navigate('/login', { next: '/' });
      const on = act.getAttribute('aria-pressed') !== 'true';
      act.setAttribute('aria-pressed', String(on));
      act.classList.toggle('pop', on);
      try { await toggleFavorite(session.user.id, act.dataset.id, on); } catch (err) {
        act.setAttribute('aria-pressed', String(!on));
        toastError(errorMessage(err));
      }
    }
  });

  syncControls();
  load();
}

/** A dialog that slides up from the bottom on phones. */
function sheet(content) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal sheet';
  render(dlg, content);
  document.body.append(dlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
  return dlg;
}

function openDates(f, apply) {
  let pick = { start: f.in || null, end: f.out || null };
  const dlg = sheet(html`
    <div class="modal-body">
      <div class="row-between mb-1">
        <h2 class="mb-0">${t('متى تحتاج السكن؟', 'When do you need a room?')}</h2>
        <button type="button" class="icon-btn" data-close aria-label="${t('إغلاق', 'Close')}">${icon('x2')}</button>
      </div>
      <p class="muted" id="dates-hint">${t('اختر يوم الوصول ثم يوم المغادرة.', 'Pick your check-in day, then your check-out day.')}</p>
      <div id="search-cal"></div>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" data-reset>${t('أي تاريخ', 'Any dates')}</button>
      <button type="button" class="btn btn-primary" data-done disabled>${t('تم', 'Done')}</button>
    </div>`);
  const done = $('[data-done]', dlg);
  const hint = $('#dates-hint', dlg);
  const update = () => {
    const ok = pick.start && pick.end;
    done.disabled = !ok;
    if (ok) hint.textContent = `${fmtRange(pick.start, pick.end)} · ${nightsLabel(nightsBetween(pick.start, pick.end))}`;
  };
  createCalendar($('#search-cal', dlg), { start: pick.start, end: pick.end, legend: false,
    onChange: (v) => { pick = v; update(); } });
  update();
  $('[data-close]', dlg).addEventListener('click', () => dlg.close());
  $('[data-reset]', dlg).addEventListener('click', () => { f.in = ''; f.out = ''; dlg.close(); apply(); });
  done.addEventListener('click', () => { f.in = pick.start; f.out = pick.end; dlg.close(); apply(); });
}

function openFilters(f, apply) {
  const dlg = sheet(html`
    <form method="dialog" id="filters-form">
      <div class="modal-body">
        <div class="row-between mb-1">
          <h2 class="mb-0">${t('فلاتر البحث', 'Search filters')}</h2>
          <button type="button" class="icon-btn" data-close aria-label="${t('إغلاق', 'Close')}">${icon('x2')}</button>
        </div>
        <div class="form">
          <fieldset class="field plain">
            <legend class="label mb-1">${t('الترتيب', 'Sort by')}</legend>
            <div class="chips">
              ${Object.entries(SORTS).map(([k, v]) => html`
                <label class="chip chip-radio"><input type="radio" name="sort" value="${k}" ${f.sort === k ? 'checked' : ''}> ${v}</label>`)}
            </div>
          </fieldset>
          <div class="form-grid">
            <div class="field"><label for="ff-min">${t('أقل سعر لليلة', 'Min price per night')}</label>
              <div class="input-group"><input id="ff-min" name="min" class="input" type="number" min="0" inputmode="numeric" value="${f.min}"><span class="suffix">₪</span></div></div>
            <div class="field"><label for="ff-max">${t('أعلى سعر لليلة', 'Max price per night')}</label>
              <div class="input-group"><input id="ff-max" name="max" class="input" type="number" min="0" inputmode="numeric" value="${f.max}"><span class="suffix">₪</span></div></div>
          </div>
          <fieldset class="field plain">
            <legend class="label mb-1">${t('لمن؟', 'For whom?')}</legend>
            <div class="chips">
              ${[['', t('الكل', 'Anyone')], ['female', GENDERS.female], ['male', GENDERS.male]].map(([k, v]) => html`
                <label class="chip chip-radio"><input type="radio" name="gender" value="${k}" ${f.gender === k ? 'checked' : ''}> ${v}</label>`)}
            </div>
          </fieldset>
          <fieldset class="field plain">
            <legend class="label mb-1">${t('المرافق', 'Amenities')}</legend>
            <div class="check-grid">
              ${Object.entries(AMENITIES).map(([k, a]) => html`
                <label class="check"><input type="checkbox" name="am" value="${k}" ${f.amenities.includes(k) ? 'checked' : ''}> ${icon(a.icon, 'icon-sm')} ${a.label}</label>`)}
            </div>
          </fieldset>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-reset>${t('مسح', 'Reset')}</button>
        <button type="submit" class="btn btn-primary">${t('عرض النتائج', 'Show results')}</button>
      </div>
    </form>`);
  const form = $('form', dlg);
  $('[data-close]', dlg).addEventListener('click', () => dlg.close());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    f.min = form.min.value;
    f.max = form.max.value;
    f.sort = form.sort.value || 'recommended';
    f.gender = form.gender.value;
    f.amenities = [...form.querySelectorAll('[name="am"]:checked')].map((c) => c.value);
    dlg.close();
    apply();
  });
  $('[data-reset]', dlg).addEventListener('click', () => {
    form.min.value = '';
    form.max.value = '';
    form.querySelector('[name="sort"][value="recommended"]').checked = true;
    form.querySelector('[name="gender"][value=""]').checked = true;
    form.querySelectorAll('[name="am"]').forEach((c) => { c.checked = false; });
  });
}
