import { html, render, $, formData, busy } from '../../lib/html.js';
import { getSettings, updateSettings } from '../../services/meta.js';
import { errorMessage } from '../../lib/errors.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { backLink } from '../../ui/common.js';

export default async function adminSettings({ el }) {
  const s = await getSettings({ fresh: true });
  render(el, html`
    ${backLink('#/admin', 'لوحة الإدارة')}
    <div class="page-head"><h1>إعدادات المنصة</h1></div>
    <form class="card form" id="settings-form" style="max-width:560px" novalidate>
      <div class="field"><label for="commission">نسبة العمولة</label>
        <div class="input-group"><input id="commission" name="commission" class="input" type="number" min="0" max="50" step="0.5" value="${Math.round(s.commission_rate * 1000) / 10}"><span class="suffix">%</span></div>
        <span class="hint">تُطبَّق على الطلبات الجديدة فقط. الحجوزات السابقة تحتفظ بنسبتها.</span></div>
      <div class="field"><label for="ttl">مهلة ردّ المالك</label>
        <div class="input-group"><input id="ttl" name="ttl" class="input" type="number" min="1" max="168" value="${s.request_ttl_hours}"><span class="suffix">ساعة</span></div></div>
      <div class="field"><label for="max_nights">أقصى مدة للحجز</label>
        <div class="input-group"><input id="max_nights" name="max_nights" class="input" type="number" min="1" max="365" value="${s.max_nights}"><span class="suffix">ليلة</span></div></div>
      <div class="field"><label for="max_open">أقصى عدد طلبات مفتوحة للطالب</label>
        <input id="max_open" name="max_open" class="input" type="number" min="1" max="50" value="${s.max_open_requests}"></div>
      <div class="field"><label for="support">رقم واتساب الدعم</label>
        <input id="support" name="support" class="input" dir="ltr" value="${s.support_whatsapp ?? ''}"></div>
      <button class="btn btn-primary" type="submit">حفظ</button>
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
        toastSuccess('تم حفظ الإعدادات');
      } catch (err) { toastError(errorMessage(err)); }
    });
  });
}
