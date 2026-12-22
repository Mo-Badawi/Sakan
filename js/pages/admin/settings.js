import { html, render, $, formData, busy } from '../../lib/html.js';
import { getSettings, updateSettings } from '../../services/meta.js';
import { errorMessage } from '../../lib/errors.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { backLink } from '../../ui/common.js';
import { t } from '../../lib/i18n.js';

export default async function adminSettings({ el }) {
  const s = await getSettings({ fresh: true });
  render(el, html`
    ${backLink('#/admin', t('لوحة الإدارة', 'Admin dashboard'))}
    <div class="page-head"><h1>${t('إعدادات المنصة', 'Platform settings')}</h1></div>
    <form class="card form" id="settings-form" style="max-width:560px" novalidate>
      <div class="field"><label for="commission">${t('نسبة العمولة', 'Commission rate')}</label>
        <div class="input-group"><input id="commission" name="commission" class="input" type="number" min="0" max="50" step="0.5" value="${Math.round(s.commission_rate * 1000) / 10}"><span class="suffix">%</span></div>
        <span class="hint">${t('تُطبَّق على الطلبات الجديدة فقط. الحجوزات السابقة تحتفظ بنسبتها.', 'Applies to new requests only. Earlier bookings keep their rate.')}</span></div>
      <div class="field"><label for="ttl">${t('مهلة ردّ المالك', 'Owner reply deadline')}</label>
        <div class="input-group"><input id="ttl" name="ttl" class="input" type="number" min="1" max="168" value="${s.request_ttl_hours}"><span class="suffix">${t('ساعة', 'hours')}</span></div></div>
      <div class="field"><label for="max_nights">${t('أقصى مدة للحجز', 'Maximum stay')}</label>
        <div class="input-group"><input id="max_nights" name="max_nights" class="input" type="number" min="1" max="365" value="${s.max_nights}"><span class="suffix">${t('ليلة', 'nights')}</span></div></div>
      <div class="field"><label for="max_open">${t('أقصى عدد طلبات مفتوحة للطالب', 'Max open requests per student')}</label>
        <input id="max_open" name="max_open" class="input" type="number" min="1" max="50" value="${s.max_open_requests}"></div>
      <div class="field"><label for="support">${t('رقم واتساب الدعم', 'Support WhatsApp number')}</label>
        <input id="support" name="support" class="input" dir="ltr" value="${s.support_whatsapp ?? ''}"></div>
      <button class="btn btn-primary" type="submit">${t('حفظ', 'Save')}</button>
    </form>`);
  $('#settings-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formData(e.currentTarget);
    await busy(e.submitter, async () => {
      try {
        await updateSettings({
          commission_rate: Number(d.commission) / 100, request_ttl_hours: Number(d.ttl), max_nights: Number(d.max_nights),
          max_open_requests: Number(d.max_open), support_whatsapp: d.support || null,
        });
        toastSuccess(t('تم حفظ الإعدادات', 'Settings saved'));
      } catch (err) { toastError(errorMessage(err)); }
    });
  });
}
