// Owner: my listings.
import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState, listingBadge, photo } from '../../ui/common.js';
import { getMyListings, setStatus, deleteListing, photoUrl } from '../../services/listings.js';
import { session } from '../../lib/session.js';
import { errorMessage } from '../../lib/errors.js';
import { confirmDialog } from '../../ui/modal.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { refresh } from '../../lib/router.js';
import { money, LISTING_TYPES } from '../../lib/format.js';

export default async function ownerListings({ el }) {
  render(el, html`
    <div class="page-head"><h1>إعلاناتي</h1><a class="btn btn-primary" href="#/owner/listings/new">${icon('plus')} إضافة سكن</a></div>
    <div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await getMyListings(session.user.id); } catch (err) { return render(body, errorState(errorMessage(err))); }
  render(body, rows.length ? html`<div class="list">${rows.map((l) => html`
    <div class="list-item" data-listing="${l.id}">
      <div class="list-item-head">
        <div class="thumb">${photo(photoUrl(l.cover_path))}</div>
        <div class="main">
          <div class="row-between"><h3>${l.title}</h3>${listingBadge(l.status)}</div>
          <div class="muted">${LISTING_TYPES[l.type]} · ${l.area} · ${money(l.price_night)} / ليلة</div>
          ${l.status === 'pending' ? html`<div class="tiny">يراجعه فريق سكن عادةً خلال يوم عمل.</div>` : ''}
        </div>
      </div>
      <div class="actions">
        <a class="btn btn-secondary btn-sm" href="#/owner/listings/${l.id}/edit">${icon('edit', 'icon-sm')} تعديل</a>
        <a class="btn btn-ghost btn-sm" href="#/owner/listings/${l.id}/calendar">${icon('calendar', 'icon-sm')} التقويم</a>
        <a class="btn btn-ghost btn-sm" href="#/listing/${l.id}">معاينة</a>
        ${l.status === 'published' ? html`<button class="btn btn-ghost btn-sm" data-status="paused" data-id="${l.id}">${icon('pause', 'icon-sm')} إيقاف مؤقت</button>` : ''}
        ${l.status === 'paused' ? html`<button class="btn btn-ghost btn-sm" data-status="published" data-id="${l.id}">${icon('play', 'icon-sm')} إعادة التفعيل</button>` : ''}
        ${['draft', 'rejected', 'pending'].includes(l.status) ? html`<button class="btn btn-ghost btn-sm" data-delete="${l.id}" style="color:var(--red)">${icon('trash', 'icon-sm')} حذف</button>` : ''}
      </div>
    </div>`)}</div>`
    : empty({ title: 'لا توجد إعلانات', body: 'أضف سكنك الأول ليبدأ الطلاب بالحجز.', iconName: 'building', action: html`<a class="btn btn-primary" href="#/owner/listings/new">إضافة سكن</a>` }));

  body.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-status]');
    const d = e.target.closest('[data-delete]');
    try {
      if (s) {
        await setStatus(s.dataset.id, s.dataset.status);
        toastSuccess(s.dataset.status === 'paused' ? 'تم إيقاف الإعلان مؤقتاً' : 'الإعلان منشور من جديد');
        refresh();
      } else if (d) {
        if (!(await confirmDialog({ title: 'حذف الإعلان؟', body: 'سيتم حذف الإعلان وصوره نهائياً.', confirm: 'حذف', danger: true }))) return;
        await deleteListing(rows.find((l) => l.id === d.dataset.delete));
        toastSuccess('تم حذف الإعلان');
        refresh();
      }
    } catch (err) { toastError(errorMessage(err)); }
  });
}
