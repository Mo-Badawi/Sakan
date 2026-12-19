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

export default async function adminCommissions({ el }) {
  render(el, html`
    <div class="page-head"><div><h1>العمولات</h1><p>العمولة تُحتسب على الحجوزات المكتملة فقط. حصّلها من المالك ثم سجّلها هنا.</p></div></div>
    <div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await commissions(); } catch (err) { return render(body, errorState(errorMessage(err))); }
  const due = rows.reduce((s, r) => s + Number(r.commission_due), 0);
  render(body, html`
    <div class="grid grid-stats mb-2">
      <div class="stat warn"><div class="label">إجمالي غير محصّل</div><div class="value">${money(due)}</div></div>
      <div class="stat"><div class="label">إجمالي محصّل</div><div class="value">${money(rows.reduce((s, r) => s + Number(r.commission_settled), 0))}</div></div>
    </div>
    ${rows.length ? html`
      <div class="table-wrap"><table class="table">
        <thead><tr><th>المالك</th><th>الهاتف</th><th>حجوزات مكتملة</th><th>قيمة الحجوزات</th><th>مستحق</th><th>محصّل</th><th></th></tr></thead>
        <tbody>${rows.map((r) => html`
          <tr><td><strong>${r.full_name}</strong></td>
            <td>${r.phone ? html`<a class="ltr" href="${whatsappLink(r.phone, `مرحباً ${r.full_name}، عمولة سكن المستحقة: ${money(r.commission_due)}`)}" target="_blank" rel="noopener">${r.phone}</a>` : '—'}</td>
            <td>${r.bookings_count}</td><td>${money(r.gross)}</td>
            <td><strong>${money(r.commission_due)}</strong></td><td>${money(r.commission_settled)}</td>
            <td>${Number(r.commission_due) > 0 ? html`<button class="btn btn-primary btn-sm" data-settle="${r.owner_id}" data-name="${r.full_name}" data-amount="${r.commission_due}">${icon('check', 'icon-sm')} تم التحصيل</button>` : ''}</td></tr>`)}</tbody>
      </table></div>` : empty({ title: 'لا توجد حجوزات مكتملة بعد', iconName: 'coins' })}`);

  body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-settle]');
    if (!b) return;
    if (!(await confirmDialog({ title: `تسجيل تحصيل ${money(b.dataset.amount)} من ${b.dataset.name}؟`, confirm: 'تسجيل' }))) return;
    try { await settleCommissions(b.dataset.settle); toastSuccess('تم تسجيل التحصيل'); refresh(); } catch (err) { toastError(errorMessage(err)); }
  });
}
