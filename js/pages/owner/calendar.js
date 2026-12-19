// Owner: see booked nights and close dates (holidays, family visits, maintenance).
import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState, backLink } from '../../ui/common.js';
import { createCalendar } from '../../ui/calendar.js';
import { getListingForEdit, getUnavailable, getBlocks, addBlock, removeBlock } from '../../services/listings.js';
import { forListing } from '../../services/bookings.js';
import { errorMessage } from '../../lib/errors.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { fmtRange, nightsBetween, nightsLabel } from '../../lib/format.js';
import { session } from '../../lib/session.js';

export default async function ownerCalendar({ el, params }) {
  render(el, spinner());
  let listing;
  try { listing = await getListingForEdit(params.id); } catch (err) { return render(el, errorState(errorMessage(err))); }
  if (!listing) return render(el, empty({ title: 'الإعلان غير موجود', iconName: 'building' }));

  render(el, html`
    ${backLink(session.is('admin') ? '#/admin/listings' : '#/owner/listings', 'إعلاناتي')}
    <div class="page-head"><div><h1>تقويم: ${listing.title}</h1><p>اختر فترة لإغلاقها أمام الحجوزات، مثل العطلة أو زيارة العائلة.</p></div></div>
    <div class="split">
      <div class="card" id="cal"></div>
      <aside class="stack">
        <div class="card" id="selection"><p class="muted mb-0">اختر يوم البداية ثم يوم النهاية من التقويم.</p></div>
        <div class="card" id="blocks"></div>
        <div class="card" id="stays"></div>
      </aside>
    </div>`);

  let sel = { start: null, end: null };
  const cal = createCalendar($('#cal', el), {
    mode: 'owner',
    ranges: await getUnavailable(listing.id),
    onChange: (v) => { sel = v; drawSelection(); },
  });

  function drawSelection() {
    const box = $('#selection', el);
    if (!sel.start || !sel.end) return render(box, html`<p class="muted mb-0">${sel.start ? 'اختر يوم النهاية (اليوم الذي يعود فيه السكن متاحاً).' : 'اختر يوم البداية ثم يوم النهاية من التقويم.'}</p>`);
    render(box, html`
      <h3>إغلاق ${nightsLabel(nightsBetween(sel.start, sel.end))}</h3>
      <p class="muted">${fmtRange(sel.start, sel.end)}</p>
      <div class="field"><label for="block-note">ملاحظة لك (اختياري)</label><input id="block-note" class="input" maxlength="120" placeholder="مثلاً: عطلة العيد"></div>
      <div class="row mt-1"><button class="btn btn-primary" data-action="block">${icon('x')} إغلاق هذه الأيام</button>
        <button class="btn btn-ghost" data-action="clear">إلغاء الاختيار</button></div>`);
  }

  async function drawLists() {
    const [blocks, bookings] = await Promise.all([getBlocks(listing.id), forListing(listing.id)]);
    render($('#blocks', el), html`
      <h3>الأيام المغلقة</h3>
      ${blocks.length ? html`<div class="list">${blocks.map((b) => html`
        <div class="row-between"><span>${fmtRange(b.start_date, b.end_date)}${b.note ? html` <span class="tiny">· ${b.note}</span>` : ''}</span>
          <button class="btn btn-ghost btn-sm" data-unblock="${b.id}">فتح</button></div>`)}</div>`
        : html`<p class="muted mb-0">لا توجد أيام مغلقة.</p>`}`);
    const upcoming = bookings.filter((b) => b.status !== 'requested');
    render($('#stays', el), html`
      <h3>الحجوزات المؤكَّدة</h3>
      ${upcoming.length ? upcoming.map((b) => html`<div class="row-between"><span>${fmtRange(b.check_in, b.check_out)}</span><a class="btn btn-ghost btn-sm" href="#/bookings/${b.id}">التفاصيل</a></div>`)
        : html`<p class="muted mb-0">لا توجد حجوزات مؤكَّدة.</p>`}`);
  }
  await drawLists();

  el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-action],[data-unblock]');
    if (!a) return;
    try {
      if (a.dataset.action === 'clear') return cal.clear();
      if (a.dataset.action === 'block') {
        await addBlock(listing.id, sel.start, sel.end, $('#block-note', el)?.value.trim());
        toastSuccess('تم إغلاق الأيام');
        cal.clear();
      } else if (a.dataset.unblock) {
        await removeBlock(a.dataset.unblock);
        toastSuccess('أصبحت الأيام متاحة من جديد');
      }
      cal.setRanges(await getUnavailable(listing.id));
      await drawLists();
    } catch (err) { toastError(errorMessage(err)); }
  });
}
