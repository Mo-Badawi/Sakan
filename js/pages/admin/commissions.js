// Admin: commission owed by each owner (collected monthly, outside the app).
import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState } from '../../ui/common.js';
import { commissions, settleCommissions } from '../../services/admin.js';
import { errorMessage } from '../../lib/errors.js';
import { confirmDialog } from '../../ui/modal.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { refresh } from '../../lib/router.js';
import { money, whatsappLink } from '../../lib/format.js';
import { t } from '../../lib/i18n.js';
import { nameL } from '../../lib/l10n.js';

export default async function adminCommissions({ el }) {
  render(el, html`
    <div class="page-head"><div><h1>${t('العمولات', 'Commissions')}</h1><p>${t('العمولة تُحتسب على الحجوزات المكتملة فقط. حصّلها من المالك ثم سجّلها هنا.', 'Commission is counted on completed stays only. Collect it from the owner, then record it here.')}</p></div></div>
    <div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await commissions(); } catch (err) { return render(body, errorState(errorMessage(err))); }
  const due = rows.reduce((s, r) => s + Number(r.commission_due), 0);
  render(body, html`
    <div class="grid grid-stats mb-2">
      <div class="stat warn"><div class="label">${t('إجمالي غير محصّل', 'Total uncollected')}</div><div class="value">${money(due)}</div></div>
      <div class="stat"><div class="label">${t('إجمالي محصّل', 'Total collected')}</div><div class="value">${money(rows.reduce((s, r) => s + Number(r.commission_settled), 0))}</div></div>
    </div>
    ${rows.length ? html`
      <div class="table-wrap"><table class="table">
        <thead><tr><th>${t('المالك', 'Owner')}</th><th>${t('الهاتف', 'Phone')}</th><th>${t('حجوزات مكتملة', 'Completed stays')}</th><th>${t('قيمة الحجوزات', 'Booking value')}</th><th>${t('مستحق', 'Due')}</th><th>${t('محصّل', 'Collected')}</th><th></th></tr></thead>
        <tbody>${rows.map((r) => html`
          <tr><td><strong>${nameL(r.full_name)}</strong></td>
            <td>${r.phone ? html`<a class="ltr" href="${whatsappLink(r.phone, t(`مرحباً ${nameL(r.full_name)}، عمولة سكن ال${t('مستحق', 'Due')}ة: ${money(r.commission_due)}`, `Hello ${nameL(r.full_name)}, your Sakan commission due: ${money(r.commission_due)}`))}" target="_blank" rel="noopener">${r.phone}</a>` : '—'}</td>
            <td>${r.bookings_count}</td><td>${money(r.gross)}</td>
            <td><strong>${money(r.commission_due)}</strong></td><td>${money(r.commission_settled)}</td>
            <td>${Number(r.commission_due) > 0 ? html`<button class="btn btn-primary btn-sm" data-settle="${r.owner_id}" data-name="${nameL(r.full_name)}" data-amount="${r.commission_due}">${icon('check', 'icon-sm')} ${t('تم التحصيل', 'Mark collected')}</button>` : ''}</td></tr>`)}</tbody>
      </table></div>` : empty({ title: t('لا توجد حجوزات مكتملة بعد', 'No completed stays yet'), iconName: 'coins' })}`);

  body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-settle]');
    if (!b) return;
    if (!(await confirmDialog({ title: t(`${t('تسجيل', 'Record')} تحصيل ${money(b.dataset.amount)} من ${b.dataset.name}؟`, `Record ${money(b.dataset.amount)} collected from ${b.dataset.name}?`), confirm: t('تسجيل', 'Record') }))) return;
    try { await settleCommissions(b.dataset.settle); toastSuccess(t('تم تسجيل التحصيل', 'Collection recorded')); refresh(); } catch (err) { toastError(errorMessage(err)); }
  });
}
