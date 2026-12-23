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
import { t } from '../../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../../lib/l10n.js';

export default async function ownerListings({ el }) {
  render(el, html`
    <div class="page-head"><h1>${t('إعلاناتي', 'My listings')}</h1><a class="btn btn-primary" href="#/owner/listings/new">${icon('plus')} ${t('إضافة سكن', 'Add a place')}</a></div>
    <div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await getMyListings(session.user.id); } catch (err) { return render(body, errorState(errorMessage(err))); }
  render(body, rows.length ? html`<div class="list">${rows.map((l) => html`
    <div class="list-item" data-listing="${l.id}">
      <div class="list-item-head">
        <div class="thumb">${photo(photoUrl(l.cover_path))}</div>
        <div class="main">
          <div class="row-between"><h3>${listingTitle(l)}</h3>${listingBadge(l.status)}</div>
          <div class="muted">${LISTING_TYPES[l.type]} · ${listingArea(l)} · ${money(l.price_night)}${t(' / ليلة', ' / night')}</div>
          ${l.status === 'pending' ? html`<div class="tiny">${t('يراجعه فريق سكن عادةً خلال يوم عمل.', 'The Sakan team usually reviews it within one working day.')}</div>` : ''}
        </div>
      </div>
      <div class="actions">
        <a class="btn btn-secondary btn-sm" href="#/owner/listings/${l.id}/edit">${icon('edit', 'icon-sm')} ${t('تعديل', 'Edit')}</a>
        <a class="btn btn-ghost btn-sm" href="#/owner/listings/${l.id}/calendar">${icon('calendar', 'icon-sm')} ${t('التقويم', 'Calendar')}</a>
        <a class="btn btn-ghost btn-sm" href="#/listing/${l.id}">${t('معاينة', 'Preview')}</a>
        ${l.status === 'published' ? html`<button class="btn btn-ghost btn-sm" data-status="paused" data-id="${l.id}">${icon('pause', 'icon-sm')} ${t('إيقاف مؤقت', 'Pause')}</button>` : ''}
        ${l.status === 'paused' ? html`<button class="btn btn-ghost btn-sm" data-status="published" data-id="${l.id}">${icon('play', 'icon-sm')} ${t('إعادة التفعيل', 'Reactivate')}</button>` : ''}
        ${['draft', 'rejected', 'pending'].includes(l.status) ? html`<button class="btn btn-ghost btn-sm" data-delete="${l.id}" style="color:var(--red)">${icon('trash', 'icon-sm')} ${t('حذف', 'Delete')}</button>` : ''}
      </div>
    </div>`)}</div>`
    : empty({ title: t('لا توجد إعلانات', 'No listings yet'), body: t('أضف سكنك الأول ليبدأ الطلاب بالحجز.', 'Add your first place so students can start booking.'), iconName: 'building', action: html`<a class="btn btn-primary" href="#/owner/listings/new">${t('إضافة سكن', 'Add a place')}</a>` }));

  body.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-status]');
    const d = e.target.closest('[data-delete]');
    try {
      if (s) {
        await setStatus(s.dataset.id, s.dataset.status);
        toastSuccess(s.dataset.status === 'paused' ? t('تم إيقاف الإعلان مؤقتاً', 'Listing paused') : t('الإعلان منشور من جديد', 'Listing is live again'));
        refresh();
      } else if (d) {
        if (!(await confirmDialog({ title: t('حذف الإعلان؟', 'Delete this listing?'), body: t('سيتم حذف الإعلان وصوره نهائياً.', 'The listing and its photos will be deleted permanently.'), confirm: t('حذف', 'Delete'), danger: true }))) return;
        await deleteListing(rows.find((l) => l.id === d.dataset.delete));
        toastSuccess(t('تم حذف الإعلان', 'Listing deleted'));
        refresh();
      }
    } catch (err) { toastError(errorMessage(err)); }
  });
}
