// Add / edit a listing, manage its photos, and move it through moderation.
// Admins use the same form to create a listing on an owner's behalf.
import { html, render, $, formData, busy } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState, listingBadge, backLink } from '../../ui/common.js';
import {
  getListingForEdit, createListing, updateListing, setStatus, uploadPhoto, deletePhoto, reorderPhotos, photoUrl,
} from '../../services/listings.js';
import { getUniversities } from '../../services/meta.js';
import { owners as listOwners } from '../../services/admin.js';
import { session } from '../../lib/session.js';
import { errorMessage } from '../../lib/errors.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { confirmDialog } from '../../ui/modal.js';
import { navigate, refresh } from '../../lib/router.js';
import { config } from '../../config.js';
import { AMENITIES, GENDERS, LISTING_TYPES } from '../../lib/format.js';

export function validateListing(d) {
  const errors = {};
  const num = (v) => (v === '' || v == null ? null : Number(v));
  if (!d.title || d.title.length < 5 || d.title.length > 80) errors.title = 'العنوان بين 5 و80 حرفاً.';
  if (!d.area || d.area.length < 2) errors.area = 'أدخل اسم المنطقة أو الحي.';
  if (!d.university_id) errors.university_id = 'اختر الجامعة الأقرب.';
  const p = num(d.price_night);
  if (p == null || Number.isNaN(p) || p < 5 || p > 2000) errors.price_night = 'سعر الليلة بين 5 و2000 ₪.';
  const w = num(d.price_week);
  if (w != null && (Number.isNaN(w) || w < 5 || w > 10000)) errors.price_week = 'السعر الأسبوعي غير صحيح.';
  else if (w != null && p != null && w >= p * 7) errors.price_week = 'يجب أن يكون أقل من سعر 7 ليالٍ ليكون خصماً.';
  const c = num(d.capacity);
  if (!c || c < 1 || c > 20) errors.capacity = 'السعة بين 1 و20.';
  const m = num(d.min_nights);
  if (!m || m < 1 || m > 30) errors.min_nights = 'بين 1 و30 ليلة.';
  const dist = num(d.distance_m);
  if (dist != null && (Number.isNaN(dist) || dist < 0 || dist > 50000)) errors.distance_m = 'المسافة بالمتر بين 0 و50000.';
  if ((d.description || '').length > 2000) errors.description = 'الوصف طويل جداً.';
  return {
    errors,
    value: {
      title: d.title, area: d.area, university_id: Number(d.university_id) || null, type: d.type, gender: d.gender,
      price_night: p, price_week: w, capacity: c, min_nights: m, distance_m: dist,
      description: d.description || '', rules: d.rules || '',
      amenities: [].concat(d.amenities || []).filter((a) => a in AMENITIES),
    },
  };
}

function fieldError(errors, k) {
  return errors[k] ? html`<span class="error" id="err-${k}">${errors[k]}</span>` : '';
}

export default async function listingForm({ el, params, query }) {
  const isAdmin = session.is('admin');
  const isNew = !params.id;
  render(el, spinner());

  let listing = null;
  let ownerOptions = [];
  const universities = await getUniversities();
  try {
    if (!isNew) {
      listing = await getListingForEdit(params.id);
      if (!listing) return render(el, empty({ title: 'الإعلان غير موجود', iconName: 'building' }));
      if (!isAdmin && listing.owner_id !== session.user.id) return render(el, empty({ title: 'لا تملك صلاحية تعديل هذا الإعلان', iconName: 'alert' }));
    }
    if (isNew && isAdmin) ownerOptions = await listOwners();
  } catch (err) {
    return render(el, errorState(errorMessage(err)));
  }

  const v = listing ?? {
    title: '', area: '', university_id: session.profile.university_id, type: 'room', gender: 'any',
    price_night: '', price_week: '', capacity: 1, min_nights: 1, distance_m: '', description: '', rules: '', amenities: ['wifi'],
  };
  let errors = {};
  const back = isAdmin ? backLink('#/admin/listings', 'إدارة الإعلانات') : backLink('#/owner/listings', 'إعلاناتي');

  function draw() {
    const photos = listing?.photos ?? [];
    render(el, html`
      ${back}
      <div class="page-head">
        <div><h1>${isNew ? 'إضافة سكن جديد' : 'تعديل الإعلان'}</h1>
          <p>${isNew ? 'الخطوة 1 من 2: معلومات السكن. بعدها تضيف الصور وترسله للمراجعة.' : html`الحالة: ${listingBadge(listing.status)}`}</p></div>
      </div>

      ${listing?.status === 'rejected' && listing.rejection_reason ? html`
        <div class="alert alert-error mb-2">${icon('alert')}<div><strong>رُفض الإعلان:</strong> ${listing.rejection_reason}<br>عدّل ما يلزم ثم أعد إرساله للمراجعة.</div></div>` : ''}
      ${listing?.status === 'pending' ? html`<div class="alert alert-info mb-2">${icon('clock')}<div>إعلانك قيد المراجعة. سنعلمك فور نشره.</div></div>` : ''}

      <form class="form" id="listing-form" novalidate>
        ${isNew && isAdmin ? html`
          <div class="card">
            <h3>${icon('users')} المالك</h3>
            <p class="muted">تضيف هذا الإعلان نيابةً عن مالك. يجب أن يكون للمالك حساب على سكن (ساعده في إنشائه من هاتفه).</p>
            <div class="field"><label for="owner_id">حساب المالك</label>
              <select id="owner_id" name="owner_id" class="select" required>
                <option value="">اختر المالك…</option>
                ${ownerOptions.map((o) => html`<option value="${o.id}" ${query.owner === o.id ? 'selected' : ''}>${o.full_name}${o.phone ? ` – ${o.phone}` : ''}</option>`)}
              </select>${fieldError(errors, 'owner_id')}</div>
          </div>` : ''}

        <div class="card form">
          <h3 class="mb-0">المعلومات الأساسية</h3>
          <div class="field"><label for="title">عنوان الإعلان</label>
            <input id="title" name="title" class="input" maxlength="80" value="${v.title}" placeholder="مثلاً: غرفة مفروشة قرب الحرم الجديد" aria-invalid="${!!errors.title}">
            ${fieldError(errors, 'title')}</div>
          <div class="form-grid">
            <div class="field"><label for="type">نوع السكن</label>
              <select id="type" name="type" class="select">${Object.entries(LISTING_TYPES).map(([k, t]) => html`<option value="${k}" ${v.type === k ? 'selected' : ''}>${t}</option>`)}</select></div>
            <div class="field"><label for="gender">مخصّص لـ</label>
              <select id="gender" name="gender" class="select">${Object.entries(GENDERS).map(([k, t]) => html`<option value="${k}" ${v.gender === k ? 'selected' : ''}>${t}</option>`)}</select></div>
            <div class="field"><label for="capacity">عدد الأشخاص</label>
              <input id="capacity" name="capacity" class="input" type="number" min="1" max="20" inputmode="numeric" value="${v.capacity}">${fieldError(errors, 'capacity')}</div>
          </div>
        </div>

        <div class="card form">
          <h3 class="mb-0">الموقع</h3>
          <div class="form-grid">
            <div class="field"><label for="university_id">أقرب جامعة</label>
              <select id="university_id" name="university_id" class="select"><option value="">اختر…</option>
                ${universities.map((u) => html`<option value="${u.id}" ${u.id === v.university_id ? 'selected' : ''}>${u.name_ar} – ${u.city_ar}</option>`)}</select>
              ${fieldError(errors, 'university_id')}</div>
            <div class="field"><label for="area">المنطقة / الحي</label>
              <input id="area" name="area" class="input" maxlength="60" value="${v.area}" placeholder="مثلاً: رفيديا">${fieldError(errors, 'area')}</div>
            <div class="field"><label for="distance_m">المسافة عن الجامعة</label>
              <div class="input-group"><input id="distance_m" name="distance_m" class="input" type="number" min="0" inputmode="numeric" value="${v.distance_m ?? ''}"><span class="suffix">متر</span></div>
              ${fieldError(errors, 'distance_m')}</div>
          </div>
          <p class="tiny mb-0">${icon('info', 'icon-sm')} لا تكتب العنوان الدقيق. يتواصل الطالب معك بعد قبول الحجز لترتيب الوصول.</p>
        </div>

        <div class="card form">
          <h3 class="mb-0">السعر</h3>
          <div class="form-grid">
            <div class="field"><label for="price_night">سعر الليلة</label>
              <div class="input-group"><input id="price_night" name="price_night" class="input" type="number" min="5" step="1" inputmode="numeric" value="${v.price_night}" aria-invalid="${!!errors.price_night}"><span class="suffix">₪</span></div>
              ${fieldError(errors, 'price_night')}</div>
            <div class="field"><label for="price_week">سعر الأسبوع (اختياري)</label>
              <div class="input-group"><input id="price_week" name="price_week" class="input" type="number" min="5" step="1" inputmode="numeric" value="${v.price_week ?? ''}"><span class="suffix">₪</span></div>
              <span class="hint">يُطبَّق تلقائياً على كل 7 ليالٍ متتالية.</span>${fieldError(errors, 'price_week')}</div>
            <div class="field"><label for="min_nights">أقل مدة حجز</label>
              <div class="input-group"><input id="min_nights" name="min_nights" class="input" type="number" min="1" max="30" inputmode="numeric" value="${v.min_nights}"><span class="suffix">ليلة</span></div>
              ${fieldError(errors, 'min_nights')}</div>
          </div>
        </div>

        <div class="card form">
          <h3 class="mb-0">المرافق</h3>
          <div class="check-grid">
            ${Object.entries(AMENITIES).map(([k, a]) => html`<label class="check"><input type="checkbox" name="amenities" value="${k}" ${v.amenities.includes(k) ? 'checked' : ''}> ${a.label}</label>`)}
          </div>
        </div>

        <div class="card form">
          <h3 class="mb-0">الوصف والقواعد</h3>
          <div class="field"><label for="description">وصف السكن</label>
            <textarea id="description" name="description" class="textarea" maxlength="2000" placeholder="صف الغرفة، المبنى، المواصلات، وما يميّز سكنك…">${v.description}</textarea>${fieldError(errors, 'description')}</div>
          <div class="field"><label for="rules">قواعد السكن (اختياري)</label>
            <textarea id="rules" name="rules" class="textarea" maxlength="1000" placeholder="مثلاً: ممنوع التدخين، الهدوء بعد الساعة 11 ليلاً.">${v.rules}</textarea></div>
        </div>

        <div id="form-error"></div>
        <div class="row">
          <button class="btn btn-primary btn-lg" type="submit">${isNew ? 'حفظ والمتابعة لإضافة الصور' : 'حفظ التغييرات'}</button>
        </div>
      </form>

      ${!isNew ? html`
        <section class="section card" id="photos">
          <div class="row-between mb-1">
            <h3 class="mb-0">${icon('camera')} الصور <span class="tiny">(${photos.length}/${config.maxPhotos})</span></h3>
            <span class="tiny">الصورة الأولى هي صورة الغلاف. أضف ${config.minPhotos} صور على الأقل.</span>
          </div>
          <div class="photo-grid" id="photo-grid">
            ${photos.map((p, i) => html`
              <div class="photo-tile" data-photo="${p.id}">
                <img src="${photoUrl(p.path)}" alt="صورة ${i + 1}">
                ${i === 0 ? html`<span class="badge badge-solid cover-flag">الغلاف</span>` : ''}
                <div class="tools">
                  ${i > 0 ? html`<button type="button" data-photo-action="cover" data-id="${p.id}">اجعلها الغلاف</button>` : html`<span></span>`}
                  <button type="button" data-photo-action="delete" data-id="${p.id}" aria-label="حذف الصورة">${icon('trash', 'icon-sm')}</button>
                </div>
              </div>`)}
            ${photos.length < config.maxPhotos ? html`
              <label class="upload-tile" id="upload-tile">
                ${icon('plus')}<span>إضافة صور</span>
                <input type="file" id="photo-input" accept="image/jpeg,image/png,image/webp" multiple>
              </label>` : ''}
          </div>
          <p class="tiny mt-1 mb-0">نصيحة: صوّر في ضوء النهار، وأضف صوراً للغرفة والسرير والحمام والمطبخ ومدخل المبنى.</p>
        </section>

        <section class="section card">
          ${statusActions()}
        </section>` : ''}
    `);
  }

  function statusActions() {
    const n = listing.photos.length;
    const enough = n >= config.minPhotos;
    const s = listing.status;
    if (s === 'draft' || s === 'rejected') {
      return html`
        <h3>الخطوة الأخيرة: الإرسال للمراجعة</h3>
        <p class="muted">${enough ? 'كل شيء جاهز. يراجع فريق سكن الإعلان عادةً خلال يوم عمل.' : `أضف ${config.minPhotos - n} صور أخرى على الأقل قبل الإرسال.`}</p>
        <div class="row">
          <button class="btn btn-accent btn-lg" data-action="submit" ${enough ? '' : 'disabled'}>إرسال للمراجعة</button>
          ${isAdmin ? html`<button class="btn btn-primary btn-lg" data-action="publish" ${enough ? '' : 'disabled'}>نشر مباشرة (مشرف)</button>` : ''}
        </div>`;
    }
    if (s === 'pending') {
      return html`<h3>قيد المراجعة</h3>
        <div class="row">
          ${isAdmin ? html`<button class="btn btn-primary" data-action="publish">نشر الإعلان</button>` : ''}
          <button class="btn btn-ghost" data-action="withdraw">سحب من المراجعة للتعديل</button>
        </div>`;
    }
    if (s === 'published') {
      return html`<h3>الإعلان منشور</h3><p class="muted">يمكنك إيقافه مؤقتاً متى شئت، مثلاً في العطلة.</p>
        <div class="row"><a class="btn btn-secondary" href="#/listing/${listing.id}">عرض الإعلان</a>
          <a class="btn btn-ghost" href="#/owner/listings/${listing.id}/calendar">${icon('calendar')} إدارة التقويم</a>
          <button class="btn btn-ghost" data-action="pause">${icon('pause')} إيقاف مؤقت</button></div>`;
    }
    return html`<h3>الإعلان متوقف مؤقتاً</h3><p class="muted">لا يظهر للطلاب حتى تعيد تفعيله.</p>
      <button class="btn btn-primary" data-action="resume">${icon('play')} إعادة التفعيل</button>`;
  }

  draw();

  el.addEventListener('submit', async (e) => {
    if (e.target.id !== 'listing-form') return;
    e.preventDefault();
    const d = formData(e.target);
    const res = validateListing(d);
    errors = res.errors;
    if (isNew && isAdmin && !d.owner_id) errors.owner_id = 'اختر المالك.';
    if (Object.keys(errors).length) {
      Object.assign(v, res.value, { amenities: res.value.amenities });
      draw();
      $('.error', el)?.closest('.field')?.querySelector('input,select,textarea')?.focus();
      return toastError('راجع الحقول المظلّلة.');
    }
    await busy(e.submitter, async () => {
      try {
        if (isNew) {
          const created = await createListing(isAdmin ? d.owner_id : session.user.id, res.value, 'draft');
          toastSuccess('تم الحفظ. أضف الصور الآن.');
          navigate(`/owner/listings/${created.id}/edit`);
        } else {
          listing = { ...listing, ...(await updateListing(listing.id, res.value)) };
          Object.assign(v, listing);
          toastSuccess('تم حفظ التغييرات');
          draw();
        }
      } catch (err) {
        render($('#form-error', el), errorState(errorMessage(err)));
      }
    });
  });

  el.addEventListener('change', async (e) => {
    if (e.target.id !== 'photo-input') return;
    const files = [...e.target.files].slice(0, config.maxPhotos - listing.photos.length);
    if (!files.length) return;
    const tile = $('#upload-tile', el);
    tile.innerHTML = '<div class="spinner" style="margin:0"></div><span>جارٍ الرفع…</span>';
    let failed = 0;
    for (const [i, file] of files.entries()) {
      try {
        const p = await uploadPhoto(listing, file, listing.photos.length + i);
        listing.photos.push(p);
      } catch (err) {
        failed++;
        console.error(err);
      }
    }
    if (failed) toastError(`تعذّر رفع ${failed} صورة. تأكد أنها صور JPG أو PNG.`);
    else toastSuccess('تم رفع الصور');
    draw();
  });

  el.addEventListener('click', async (e) => {
    const pa = e.target.closest('[data-photo-action]');
    if (pa) {
      const id = pa.dataset.id;
      try {
        if (pa.dataset.photoAction === 'delete') {
          if (!(await confirmDialog({ title: 'حذف الصورة؟', confirm: 'حذف', danger: true }))) return;
          await deletePhoto(listing.photos.find((p) => p.id === id));
          listing.photos = listing.photos.filter((p) => p.id !== id);
        } else {
          const p = listing.photos.find((x) => x.id === id);
          listing.photos = [p, ...listing.photos.filter((x) => x.id !== id)];
          await reorderPhotos(listing.photos.map((x) => x.id));
          listing.photos.forEach((x, i) => { x.position = i; });
        }
        draw();
      } catch (err) { toastError(errorMessage(err)); }
      return;
    }
    const a = e.target.closest('[data-action]');
    if (!a || !listing) return;
    const next = { submit: 'pending', publish: 'published', withdraw: 'draft', pause: 'paused', resume: 'published' }[a.dataset.action];
    if (!next) return;
    await busy(a, async () => {
      try {
        listing = { ...listing, ...(await setStatus(listing.id, next)) };
        toastSuccess({
          pending: 'أُرسل الإعلان للمراجعة. سنعلمك فور نشره.', published: 'الإعلان منشور', draft: 'سُحب الإعلان من المراجعة', paused: 'تم إيقاف الإعلان مؤقتاً',
        }[next]);
        if (next === 'pending' && !isAdmin) return navigate('/owner/listings');
        refresh();
      } catch (err) { toastError(errorMessage(err)); }
    });
  });
}
