// Browse & search listings. Filters live in the URL so results are shareable.
import { html, render, $, $$ } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { spinner, empty, errorState } from '../ui/common.js';
import { listingCard } from '../ui/listing-card.js';
import { search } from '../services/listings.js';
import { getUniversities } from '../services/meta.js';
import { favoriteIds, toggleFavorite } from '../services/favorites.js';
import { session } from '../lib/session.js';
import { errorMessage } from '../lib/errors.js';
import { AMENITIES, LISTING_TYPES, today, addDays, firstName } from '../lib/format.js';
import { navigate, href } from '../lib/router.js';
import { toastError } from '../ui/toast.js';

const SORTS = {
  recommended: 'الأنسب',
  price_asc: 'السعر: الأقل أولاً',
  price_desc: 'السعر: الأعلى أولاً',
  distance: 'الأقرب للجامعة',
  rating: 'الأعلى تقييماً',
  newest: 'الأحدث',
};

export default async function home({ el, query }) {
  const f = {
    uni: query.uni || '', in: query.in || '', out: query.out || '', q: query.q || '',
    gender: query.gender || '', type: query.type || '', min: query.min || '', max: query.max || '',
    amenities: query.am ? query.am.split(',').filter((a) => a in AMENITIES) : [],
    sort: query.sort in SORTS ? query.sort : 'recommended',
  };
  const universities = await getUniversities();
  const greeting = session.profile?.full_name ? `أهلاً ${firstName(session.profile.full_name)} 👋` : 'سكن قريب من جامعتك';

  render(el, html`
    <section class="hero">
      <h1>${greeting}</h1>
      <p>احجز غرفة بالليلة أو بالأسبوع، وادفع فقط على الأيام التي تداوم فيها.</p>
      <form class="search-panel" id="search-form" role="search">
        <div class="field">
          <label for="f-uni">الجامعة</label>
          <select id="f-uni" name="uni" class="select">
            <option value="">كل الجامعات</option>
            ${universities.map((u) => html`<option value="${u.id}" ${String(u.id) === f.uni ? 'selected' : ''}>${u.name_ar} – ${u.city_ar}</option>`)}
          </select>
        </div>
        <div class="field">
          <label for="f-in">الوصول</label>
          <input id="f-in" name="in" type="date" class="input" min="${today()}" value="${f.in}">
        </div>
        <div class="field">
          <label for="f-out">المغادرة</label>
          <input id="f-out" name="out" type="date" class="input" min="${f.in ? addDays(f.in, 1) : addDays(today(), 1)}" value="${f.out}">
        </div>
        <button class="btn btn-primary btn-lg" type="submit">${icon('search')} ابحث</button>
      </form>
    </section>

    <div class="filters-bar">
      <div class="chips" role="group" aria-label="تصفية سريعة">
        <button type="button" class="chip" data-chip="gender:female" aria-pressed="${f.gender === 'female'}">للطالبات</button>
        <button type="button" class="chip" data-chip="gender:male" aria-pressed="${f.gender === 'male'}">للطلاب</button>
        ${Object.entries(LISTING_TYPES).map(([k, v]) => html`<button type="button" class="chip" data-chip="type:${k}" aria-pressed="${f.type === k}">${v}</button>`)}
        <button type="button" class="chip" data-chip="am:wifi" aria-pressed="${f.amenities.includes('wifi')}">${icon('wifi', 'icon-sm')} واي فاي</button>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" data-action="more-filters">${icon('filter', 'icon-sm')} فلاتر</button>
    </div>

    <div class="row-between mb-1">
      <div class="input-group" style="flex:1;min-width:200px;max-width:420px">
        <label class="visually-hidden" for="f-q">ابحث بالاسم أو المنطقة</label>
        <input id="f-q" class="input" type="search" placeholder="ابحث بالاسم أو المنطقة… مثل رفيديا" value="${f.q}">
      </div>
      <label class="row sort-label" for="f-sort">ترتيب
        <select id="f-sort" class="select" style="min-height:38px;width:auto">
          ${Object.entries(SORTS).map(([k, v]) => html`<option value="${k}" ${f.sort === k ? 'selected' : ''}>${v}</option>`)}
        </select>
      </label>
    </div>
    <p class="results-meta" id="results-meta" aria-live="polite"></p>
    <div id="results"></div>

    ${!session.signedIn ? html`
      <section class="section card card-flat">
        <div class="row-between">
          <div>
            <h2 class="mb-1">عندك غرفة أو شقة قرب جامعة؟</h2>
            <p class="muted mb-0">اعرضها على سكن مجاناً واربح من الأيام الفارغة. تدفع عمولة فقط عن الحجوزات المكتملة.</p>
          </div>
          <a class="btn btn-accent" href="#/owners">أضف سكنك</a>
        </div>
      </section>` : ''}
  `);

  const results = $('#results', el);
  let favs = new Set();
  if (session.is('student')) favs = await favoriteIds(session.user.id).catch(() => new Set());

  const syncUrl = () => {
    const q = { uni: f.uni, in: f.in, out: f.out, q: f.q, gender: f.gender, type: f.type, min: f.min, max: f.max,
      am: f.amenities.join(','), sort: f.sort === 'recommended' ? '' : f.sort };
    history.replaceState(null, '', href('/', q));
  };

  async function load() {
    render(results, spinner());
    try {
      const datesValid = f.in && f.out && f.out > f.in;
      const rows = await search({ ...f, in: datesValid ? f.in : '', out: datesValid ? f.out : '' });
      const meta = $('#results-meta', el);
      meta.textContent = rows.length ? `${rows.length} سكن متاح${datesValid ? ' في التواريخ المختارة' : ''}` : '';
      const carry = datesValid ? `?in=${f.in}&out=${f.out}` : '';
      render(results, rows.length
        ? html`<div class="grid grid-cards">${rows.map((l) => listingCard(l, { fav: session.is('student') ? favs.has(l.id) : null, query: carry }))}</div>`
        : empty({ title: 'لا توجد نتائج', body: 'جرّب تغيير التواريخ أو إزالة بعض الفلاتر.', iconName: 'search',
            action: html`<button class="btn btn-secondary" data-action="clear">مسح الفلاتر</button>` }));
    } catch (err) {
      render(results, errorState(errorMessage(err)));
    }
  }

  const apply = () => {
    // The filters dialog can change amenities too; keep the quick chip in sync.
    $('[data-chip="am:wifi"]', el)?.setAttribute('aria-pressed', String(f.amenities.includes('wifi')));
    syncUrl();
    load();
  };

  $('#search-form', el).addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    f.uni = form.uni.value;
    f.in = form.in.value;
    f.out = form.out.value;
    if (f.in && f.out && f.out <= f.in) { toastError('تاريخ المغادرة يجب أن يكون بعد تاريخ الوصول.'); return; }
    apply();
  });
  $('#f-in', el).addEventListener('change', (e) => {
    const out = $('#f-out', el);
    out.min = e.target.value ? addDays(e.target.value, 1) : addDays(today(), 1);
    if (out.value && e.target.value && out.value <= e.target.value) out.value = addDays(e.target.value, 1);
  });

  let t;
  $('#f-q', el).addEventListener('input', (e) => {
    clearTimeout(t);
    t = setTimeout(() => { f.q = e.target.value.trim(); apply(); }, 300);
  });
  $('#f-sort', el).addEventListener('change', (e) => { f.sort = e.target.value; apply(); });

  el.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-chip]');
    if (chip) {
      const [key, val] = chip.dataset.chip.split(':');
      if (key === 'am') {
        f.amenities = f.amenities.includes(val) ? f.amenities.filter((a) => a !== val) : [...f.amenities, val];
      } else {
        f[key] = f[key] === val ? '' : val;
        $$(`[data-chip^="${key}:"]`, el).forEach((c) => c.setAttribute('aria-pressed', String(c === chip && f[key] === val)));
      }
      if (key === 'am') chip.setAttribute('aria-pressed', String(f.amenities.includes(val)));
      return apply();
    }
    const act = e.target.closest('[data-action]');
    if (!act) return;
    if (act.dataset.action === 'clear') return navigate('/');
    if (act.dataset.action === 'more-filters') return openFilters(f, apply);
    if (act.dataset.action === 'fav') {
      e.preventDefault();
      if (!session.signedIn) return navigate('/login', { next: '/' });
      const on = act.getAttribute('aria-pressed') !== 'true';
      act.setAttribute('aria-pressed', String(on));
      try { await toggleFavorite(session.user.id, act.dataset.id, on); } catch (err) {
        act.setAttribute('aria-pressed', String(!on));
        toastError(errorMessage(err));
      }
    }
  });

  load();
}

function openFilters(f, apply) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal';
  render(dlg, html`
    <form method="dialog" id="filters-form">
      <div class="modal-body">
        <h2>فلاتر البحث</h2>
        <div class="form">
          <div class="form-grid">
            <div class="field"><label for="ff-min">أقل سعر لليلة</label>
              <div class="input-group"><input id="ff-min" name="min" class="input" type="number" min="0" inputmode="numeric" value="${f.min}"><span class="suffix">₪</span></div></div>
            <div class="field"><label for="ff-max">أعلى سعر لليلة</label>
              <div class="input-group"><input id="ff-max" name="max" class="input" type="number" min="0" inputmode="numeric" value="${f.max}"><span class="suffix">₪</span></div></div>
          </div>
          <fieldset class="field" style="border:0;padding:0;margin:0">
            <legend class="label mb-1">المرافق</legend>
            <div class="check-grid">
              ${Object.entries(AMENITIES).map(([k, a]) => html`
                <label class="check"><input type="checkbox" name="am" value="${k}" ${f.amenities.includes(k) ? 'checked' : ''}> ${a.label}</label>`)}
            </div>
          </fieldset>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-reset>مسح</button>
        <button type="submit" class="btn btn-primary">عرض النتائج</button>
      </div>
    </form>`);
  document.body.append(dlg);
  const form = dlg.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    f.min = form.min.value;
    f.max = form.max.value;
    f.amenities = [...form.querySelectorAll('[name="am"]:checked')].map((c) => c.value);
    dlg.close();
    apply();
  });
  dlg.querySelector('[data-reset]').addEventListener('click', () => {
    form.reset();
    form.min.value = '';
    form.max.value = '';
    form.querySelectorAll('[name="am"]').forEach((c) => { c.checked = false; });
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}
