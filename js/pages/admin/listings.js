// Admin: moderation queue and all listings.
import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState, listingBadge, photo } from '../../ui/common.js';
import { adminListings, adminStatusCounts, approve, reject, setStatus, photoUrl } from '../../services/listings.js';
import { errorMessage } from '../../lib/errors.js';
import { promptDialog } from '../../ui/modal.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { refresh } from '../../lib/router.js';
import { money, LISTING_STATUS, LISTING_TYPES, GENDERS, timeAgo, cardCity } from '../../lib/format.js';
import { t } from '../../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../../lib/l10n.js';

export default async function adminListingsPage({ el, query }) {
  const status = query.status in LISTING_STATUS ? query.status : 'pending';
  render(el, html`
    <div class="page-head"><h1>${t('الإعلانات', 'Listings')}</h1><a class="btn btn-primary" href="#/owner/listings/new">${icon('plus')} ${t('إعلان لمالك', 'Listing for an owner')}</a></div>
    <div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  let counts;
  try { [rows, counts] = await Promise.all([adminListings(status), adminStatusCounts()]); } catch (err) { return render(body, errorState(errorMessage(err))); }

  render(body, html`
    <div class="tabs" role="tablist">
      ${Object.entries(LISTING_STATUS).map(([k, s]) => html`<a class="tab" role="tab" href="#/admin/listings?status=${k}" aria-selected="${k === status}">${s.label}<span class="count">${counts[k] || 0}</span></a>`)}
    </div>
    ${rows.length ? html`<div class="list">${rows.map((l) => html`
      <div class="list-item" data-listing="${l.id}">
        <div class="list-item-head">
          <div class="thumb">${photo(photoUrl(l.cover_path))}</div>
          <div class="main">
            <div class="row-between"><h3>${listingTitle(l)}</h3>${listingBadge(l.status)}</div>
            <div class="muted">${LISTING_TYPES[l.type]} · ${GENDERS[l.gender]} · ${listingArea(l)}${t('، ', ', ')}${cardCity(l)} · ${money(l.price_night)}${t('/ليلة', '/night')}</div>
            <div class="tiny">${t('المالك: ', 'Owner: ')}${nameL(l.owner_name)} ${l.owner_verified ? t('· موثّق', '· verified') : t('· غير موثّق', '· not verified')}${t(' · آخر تحديث ', ' · updated ')}${timeAgo(l.updated_at)}</div>
          </div>
        </div>
        <div class="actions">
          <a class="btn btn-secondary btn-sm" href="#/listing/${l.id}">${t('مراجعة التفاصيل', 'Review details')}</a>
          ${l.status === 'pending' ? html`
            <button class="btn btn-primary btn-sm" data-approve="${l.id}">${icon('check', 'icon-sm')} ${t('نشر', 'Publish')}</button>
            <button class="btn btn-danger btn-sm" data-reject="${l.id}">${icon('x', 'icon-sm')} ${t('رفض', 'Reject')}</button>` : ''}
          ${l.status === 'published' ? html`<button class="btn btn-ghost btn-sm" data-unpublish="${l.id}">${icon('pause', 'icon-sm')} ${t('إيقاف', 'Pause')}</button>` : ''}
          <a class="btn btn-ghost btn-sm" href="#/owner/listings/${l.id}/edit">${icon('edit', 'icon-sm')} ${t('تعديل', 'Edit')}</a>
        </div>
      </div>`)}</div>`
      : empty({ title: status === 'pending' ? t('لا توجد إعلانات بانتظار المراجعة 🎉', 'Nothing waiting for review 🎉') : t('لا توجد إعلانات', 'No listings'), iconName: 'building' })}`);

  body.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-approve],[data-reject],[data-unpublish]');
    if (!btn) return;
    try {
      if (btn.dataset.approve) { await approve(btn.dataset.approve); toastSuccess(t('تم نشر الإعلان وإبلاغ المالك', 'Published; the owner was notified')); }
      if (btn.dataset.reject) {
        const reason = await promptDialog({ title: t('رفض الإعلان', 'Reject listing'), label: t('سبب الرفض (يظهر للمالك)', 'Reason (shown to the owner)'), required: true, confirm: t('رفض', 'Reject'), danger: true,
          placeholder: t('مثلاً: الصور غير واضحة، يرجى إضافة صور للحمام والمطبخ.', 'e.g. Photos are unclear; please add photos of the bathroom and kitchen.') });
        if (reason == null) return;
        await reject(btn.dataset.reject, reason);
        toastSuccess(t('تم رفض الإعلان وإبلاغ المالك', 'Rejected; the owner was notified'));
      }
      if (btn.dataset.unpublish) { await setStatus(btn.dataset.unpublish, 'paused'); toastSuccess(t('تم إيقاف الإعلان', 'Listing paused')); }
      refresh();
    } catch (err) { toastError(errorMessage(err)); }
  });
}
