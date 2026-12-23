// Admin: users, owner verification, roles.
import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState } from '../../ui/common.js';
import { users as listUsers, updateUser } from '../../services/admin.js';
import { session } from '../../lib/session.js';
import { errorMessage } from '../../lib/errors.js';
import { confirmDialog } from '../../ui/modal.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { ROLES, fmtDateTime, whatsappLink } from '../../lib/format.js';
import { t } from '../../lib/i18n.js';
import { nameL } from '../../lib/l10n.js';

export default async function adminUsers({ el, query }) {
  render(el, html`<div class="page-head"><h1>${t('المستخدمون', 'Users')}</h1></div><div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await listUsers(); } catch (err) { return render(body, errorState(errorMessage(err))); }
  const f = { q: '', role: query.filter === 'unverified' ? 'owner' : '', unverified: query.filter === 'unverified' };

  function draw() {
    const q = f.q.toLowerCase();
    const list = rows.filter((u) => (!f.role || u.role === f.role) && (!f.unverified || !u.verified)
      && (!q || [u.full_name, u.email, u.phone].some((x) => (x || '').toLowerCase().includes(q))));
    render(body, html`
      <div class="row mb-2">
        <input class="input" id="u-q" type="search" placeholder="${t('ابحث بالاسم أو البريد أو الهاتف', 'Search by name, email or phone')}" value="${f.q}" style="max-width:320px">
        <select class="select" id="u-role" style="width:auto">
          <option value="">${t('كل الأدوار', 'All roles')}</option>
          ${Object.entries(ROLES).map(([k, r]) => html`<option value="${k}" ${f.role === k ? 'selected' : ''}>${r}</option>`)}
        </select>
        <label class="check"><input type="checkbox" id="u-unv" ${f.unverified ? 'checked' : ''}>${t(' غير موثّق فقط', ' Unverified only')}</label>
      </div>
      ${list.length ? html`
        <div class="table-wrap"><table class="table">
          <thead><tr><th>${t('الاسم', 'Name')}</th><th>${t('البريد', 'Email')}</th><th>${t('الهاتف', 'Phone')}</th><th>${t('الدور', 'Role')}</th><th>${t('إعلانات', 'Listings')}</th><th>${t('التوثيق', 'Verification')}</th><th>${t('التسجيل', 'Joined')}</th></tr></thead>
          <tbody>${list.map((u) => html`
            <tr data-user="${u.id}">
              <td><strong>${nameL(u.full_name) || '—'}</strong></td>
              <td><span class="ltr">${u.email}</span></td>
              <td>${u.phone ? html`<a href="${whatsappLink(u.phone)}" target="_blank" rel="noopener" class="ltr">${u.phone}</a>` : '—'}</td>
              <td>
                <select class="select" data-role="${u.id}" style="min-height:34px;width:auto" ${u.id === session.user.id ? 'disabled' : ''} aria-label="${t(`دور ${nameL(u.full_name)}`, `Role of ${nameL(u.full_name)}`)}">
                  ${Object.entries(ROLES).map(([k, r]) => html`<option value="${k}" ${u.role === k ? 'selected' : ''}>${r}</option>`)}
                </select>
              </td>
              <td>${u.listings_count}</td>
              <td>${u.role === 'owner' ? html`<button class="btn btn-sm ${u.verified ? 'btn-secondary' : 'btn-primary'}" data-verify="${u.id}" data-value="${!u.verified}">
                ${u.verified ? html`${icon('shield', 'icon-sm')}${t(' موثّق – إلغاء', ' Verified – undo')}` : t('توثيق', 'Verify')}</button>` : '—'}</td>
              <td class="tiny">${fmtDateTime(u.created_at)}</td>
            </tr>`)}</tbody>
        </table></div>` : empty({ title: t('لا يوجد مستخدمون مطابقون', 'No matching users'), iconName: 'users' })}`);
  }
  draw();

  body.addEventListener('input', (e) => { if (e.target.id === 'u-q') { f.q = e.target.value; draw(); $('#u-q', body).focus(); } });
  body.addEventListener('change', async (e) => {
    if (e.target.id === 'u-role') { f.role = e.target.value; return draw(); }
    if (e.target.id === 'u-unv') { f.unverified = e.target.checked; return draw(); }
    const id = e.target.dataset.role;
    if (!id) return;
    const u = rows.find((x) => x.id === id);
    const role = e.target.value;
    if (!(await confirmDialog({ title: t(`${t('تغيير', 'Change')} دور ${nameL(u.full_name)} إلى "${ROLES[role]}"؟`, `Change ${nameL(u.full_name)}'s role to "${ROLES[role]}"?`), body: role === 'admin' ? t('سيحصل على صلاحيات الإدارة الكاملة.', 'They will get full admin rights.') : '', confirm: t('تغيير', 'Change') }))) {
      e.target.value = u.role;
      return;
    }
    try { await updateUser(id, { role }); u.role = role; toastSuccess(t('تم تغيير الدور', 'Role changed')); draw(); } catch (err) { e.target.value = u.role; toastError(errorMessage(err)); }
  });
  body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-verify]');
    if (!b) return;
    const u = rows.find((x) => x.id === b.dataset.verify);
    const value = b.dataset.value === 'true';
    try { await updateUser(u.id, { verified: value }); u.verified = value; toastSuccess(value ? t('تم توثيق المالك', 'Owner verified') : t('أُلغي التوثيق', 'Verification removed')); draw(); } catch (err) { toastError(errorMessage(err)); }
  });
}
