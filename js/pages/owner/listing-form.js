// Add / edit a listing, manage its photos, and move it through moderation.
// Admins use the same form to create a listing on an owner's behalf.
import { html, render, $, formData, busy } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState, listingBadge, backLink, userText } from '../../ui/common.js';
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
import { AMENITIES, GENDERS, LISTING_TYPES, uniName, uniCity } from '../../lib/format.js';
import { t } from '../../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../../lib/l10n.js';

export function validateListing(d) {
  const errors = {};
  const num = (v) => (v === '' || v == null ? null : Number(v));
  if (!d.title || d.title.length < 5 || d.title.length > 80) errors.title = t('العنوان بين 5 و80 حرفاً.', 'Title must be 5–80 characters.');
  if (!d.area || d.area.length < 2) errors.area = t('أدخل اسم المنطقة أو الحي.', 'Enter the area or neighbourhood.');
  if (!d.university_id) errors.university_id = t('اختر الجامعة الأقرب.', 'Choose the nearest university.');
  const p = num(d.price_night);
  if (p == null || Number.isNaN(p) || p < 5 || p > 2000) errors.price_night = t('سعر الليلة بين 5 و2000 ₪.', 'Nightly price must be 5–2000 ₪.');
  const w = num(d.price_week);
  if (w != null && (Number.isNaN(w) || w < 5 || w > 10000)) errors.price_week = t('السعر الأسبوعي غير صحيح.', 'Weekly price is not valid.');
  else if (w != null && p != null && w >= p * 7) errors.price_week = t('يجب أن يكون أقل من سعر 7 ليالٍ ليكون خصماً.', 'It must be less than 7 nights\' price to be a discount.');
  const c = num(d.capacity);
  if (!c || c < 1 || c > 20) errors.capacity = t('السعة بين 1 و20.', 'Capacity must be 1–20.');
  const m = num(d.min_nights);
  if (!m || m < 1 || m > 30) errors.min_nights = t('بين 1 و30 ليلة.', 'Between 1 and 30 nights.');
  const dist = num(d.distance_m);
  if (dist != null && (Number.isNaN(dist) || dist < 0 || dist > 50000)) errors.distance_m = t('المسافة بالمتر بين 0 و50000.', 'Distance in metres must be 0–50000.');
  if ((d.description || '').length > 2000) errors.description = t('الوصف طويل جداً.', 'The description is too long.');
  const ten = (d.title_en || '').trim();
  if (ten && (ten.length < 5 || ten.length > 80)) errors.title_en = t('العنوان الإنجليزي بين 5 و80 حرفاً.', 'The English title must be 5–80 characters.');
  const aen = (d.area_en || '').trim();
  if (aen && aen.length < 2) errors.area_en = t('اسم المنطقة قصير جداً.', 'The area name is too short.');
  return {
    errors,
    value: {
      title: d.title, area: d.area, university_id: Number(d.university_id) || null, type: d.type, gender: d.gender,
      price_night: p, price_week: w, capacity: c, min_nights: m, distance_m: dist,
      description: d.description || '', rules: d.rules || '',
      title_en: ten || null, area_en: aen || null,
      description_en: (d.description_en || '').trim(), rules_en: (d.rules_en || '').trim(),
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
      if (!listing) return render(el, empty({ title: t('الإعلان غير موجود', 'Listing not found'), iconName: 'building' }));
      if (!isAdmin && listing.owner_id !== session.user.id) return render(el, empty({ title: t('لا تملك صلاحية تعديل هذا الإعلان', 'You cannot edit this listing'), iconName: 'alert' }));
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
  const back = isAdmin ? backLink('#/admin/listings', t('إدارة الإعلانات', 'Manage listings')) : backLink('#/owner/listings', t('إعلاناتي', 'My listings'));

  function draw() {
    const photos = listing?.photos ?? [];
    render(el, html`
      ${back}
      <div class="page-head">
        <div><h1>${isNew ? t('إضافة سكن جديد', 'Add a new place') : t('تعديل الإعلان', 'Edit listing')}</h1>
          <p>${isNew ? t('الخطوة 1 من 2: معلومات السكن. بعدها تضيف الصور وترسله للمراجعة.', 'Step 1 of 2: details about your place. Then you add photos and send it for review.') : html`${t('الحالة: ', 'Status: ')}${listingBadge(listing.status)}`}</p></div>
      </div>

      ${listing?.status === 'rejected' && listing.rejection_reason ? html`
        <div class="alert alert-error mb-2">${icon('alert')}<div><strong>${t('رُفض الإعلان:', 'Listing rejected:')}</strong> ${userText(listing.rejection_reason)}<br>${t('عدّل ما يلزم ثم أعد إرساله للمراجعة.', 'Make the changes, then send it for review again.')}</div></div>` : ''}
      ${listing?.status === 'pending' ? html`<div class="alert alert-info mb-2">${icon('clock')}<div>${t('إعلانك قيد المراجعة. سنعلمك فور نشره.', 'Your listing is in review. We will let you know when it is live.')}</div></div>` : ''}

      <form class="form" id="listing-form" novalidate>
        ${isNew && isAdmin ? html`
          <div class="card">
            <h3>${icon('users')} ${t('المالك', 'Owner')}</h3>
            <p class="muted">${t('تضيف هذا الإعلان نيابةً عن مالك. يجب أن يكون للمالك حساب على سكن (ساعده في إنشائه من هاتفه).', 'You are adding this listing for an owner. The owner needs a Sakan account (help them create one on their phone).')}</p>
            <div class="field"><label for="owner_id">${t('حساب المالك', 'Owner account')}</label>
              <select id="owner_id" name="owner_id" class="select" required>
                <option value="">${t('اختر المالك…', 'Choose the owner…')}</option>
                ${ownerOptions.map((o) => html`<option value="${o.id}" ${query.owner === o.id ? 'selected' : ''}>${nameL(o.full_name)}${o.phone ? ` – ${o.phone}` : ''}</option>`)}
              </select>${fieldError(errors, 'owner_id')}</div>
          </div>` : ''}

        <div class="card form">
          <h3 class="mb-0">${t('المعلومات الأساسية', 'Basics')}</h3>
          <div class="field"><label for="title">${t('عنوان الإعلان', 'Listing title')}</label>
            <input id="title" name="title" class="input" maxlength="80" value="${v.title}" placeholder="${t('مثلاً: غرفة مفروشة قرب الحرم الجديد', 'e.g. Furnished room near the new campus')}" aria-invalid="${!!errors.title}">
            ${fieldError(errors, 'title')}</div>
          <div class="form-grid">
            <div class="field"><label for="type">${t('نوع السكن', 'Type')}</label>
              <select id="type" name="type" class="select">${Object.entries(LISTING_TYPES).map(([k, lbl]) => html`<option value="${k}" ${v.type === k ? 'selected' : ''}>${lbl}</option>`)}</select></div>
            <div class="field"><label for="gender">${t('مخصّص لـ', 'For')}</label>
              <select id="gender" name="gender" class="select">${Object.entries(GENDERS).map(([k, lbl]) => html`<option value="${k}" ${v.gender === k ? 'selected' : ''}>${lbl}</option>`)}</select></div>
            <div class="field"><label for="capacity">${t('عدد الأشخاص', 'Guests')}</label>
              <input id="capacity" name="capacity" class="input" type="number" min="1" max="20" inputmode="numeric" value="${v.capacity}">${fieldError(errors, 'capacity')}</div>
          </div>
        </div>

        <div class="card form">
          <h3 class="mb-0">${t('الموقع', 'Location')}</h3>
          <div class="form-grid">
            <div class="field"><label for="university_id">${t('أقرب جامعة', 'Nearest university')}</label>
              <select id="university_id" name="university_id" class="select"><option value="">${t('اختر…', 'Choose…')}</option>
                ${universities.map((u) => html`<option value="${u.id}" ${u.id === v.university_id ? 'selected' : ''}>${uniName(u)} – ${uniCity(u)}</option>`)}</select>
              ${fieldError(errors, 'university_id')}</div>
            <div class="field"><label for="area">${t('المنطقة / الحي', 'Area / neighbourhood')}</label>
              <input id="area" name="area" class="input" maxlength="60" value="${v.area}" placeholder="${t('مثلاً: رفيديا', 'e.g. Rafidia')}">${fieldError(errors, 'area')}</div>
            <div class="field"><label for="distance_m">${t('المسافة عن الجامعة', 'Distance to campus')}</label>
              <div class="input-group"><input id="distance_m" name="distance_m" class="input" type="number" min="0" inputmode="numeric" value="${v.distance_m ?? ''}"><span class="suffix">${t('متر', 'm')}</span></div>
              ${fieldError(errors, 'distance_m')}</div>
          </div>
          <p class="tiny mb-0">${icon('info', 'icon-sm')} ${t('لا تكتب العنوان الدقيق. يتواصل الطالب معك بعد قبول الحجز لترتيب الوصول.', 'Do not write the exact address. The student contacts you after acceptance to arrange arrival.')}</p>
        </div>

        <div class="card form">
          <h3 class="mb-0">${t('السعر', 'Price')}</h3>
          <div class="form-grid">
            <div class="field"><label for="price_night">${t('سعر الليلة', 'Price per night')}</label>
              <div class="input-group"><input id="price_night" name="price_night" class="input" type="number" min="5" step="1" inputmode="numeric" value="${v.price_night}" aria-invalid="${!!errors.price_night}"><span class="suffix">₪</span></div>
              ${fieldError(errors, 'price_night')}</div>
            <div class="field"><label for="price_week">${t('سعر الأسبوع (اختياري)', 'Price per week (optional)')}</label>
              <div class="input-group"><input id="price_week" name="price_week" class="input" type="number" min="5" step="1" inputmode="numeric" value="${v.price_week ?? ''}"><span class="suffix">₪</span></div>
              <span class="hint">${t('يُطبَّق تلقائياً على كل 7 ليالٍ متتالية.', 'Applied automatically to every 7 nights in a row.')}</span>${fieldError(errors, 'price_week')}</div>
            <div class="field"><label for="min_nights">${t('أقل مدة حجز', 'Minimum stay')}</label>
              <div class="input-group"><input id="min_nights" name="min_nights" class="input" type="number" min="1" max="30" inputmode="numeric" value="${v.min_nights}"><span class="suffix">${t('ليلة', 'nights')}</span></div>
              ${fieldError(errors, 'min_nights')}</div>
          </div>
        </div>

        <div class="card form">
          <h3 class="mb-0">${t('المرافق', 'Amenities')}</h3>
          <div class="check-grid">
            ${Object.entries(AMENITIES).map(([k, a]) => html`<label class="check"><input type="checkbox" name="amenities" value="${k}" ${v.amenities.includes(k) ? 'checked' : ''}> ${a.label}</label>`)}
          </div>
        </div>

        <div class="card form">
          <h3 class="mb-0">${t('الوصف والقواعد', 'Description & rules')}</h3>
          <div class="field"><label for="description">${t('وصف السكن', 'Description')}</label>
            <textarea id="description" name="description" class="textarea" maxlength="2000" placeholder="${t('صف الغرفة، المبنى، المواصلات، وما يميّز سكنك…', 'Describe the room, the building, transport, and what makes your place special…')}">${v.description}</textarea>${fieldError(errors, 'description')}</div>
          <div class="field"><label for="rules">${t('قواعد السكن (اختياري)', 'House rules (optional)')}</label>
            <textarea id="rules" name="rules" class="textarea" maxlength="1000" placeholder="${t('مثلاً: ممنوع التدخين، الهدوء بعد الساعة 11 ليلاً.', 'e.g. No smoking, quiet after 11 pm.')}">${v.rules}</textarea></div>
        </div>

        <details class="card form lang-version" ${v.title_en || v.description_en || errors.title_en || errors.area_en ? 'open' : ''}>
          <summary><h3 class="mb-0">${icon('globe')} ${t('النسخة الإنجليزية (اختياري)', 'English version (optional)')}</h3>
            <span class="tiny">${t('تظهر لمن يستخدم سكن باللغة الإنجليزية. إن تركتها فارغة نعرض عنواناً تلقائياً من نوع السكن والجامعة.', 'Shown to people using Sakan in English. Fill it in if you wrote the details above in Arabic; if you leave it empty we show a title made from the type and university.')}</span></summary>
          <div class="field"><label for="title_en">${t('العنوان بالإنجليزية', 'Title in English')}</label>
            <input id="title_en" name="title_en" class="input" dir="ltr" lang="en" maxlength="80" value="${v.title_en ?? ''}" aria-invalid="${!!errors.title_en}">${fieldError(errors, 'title_en')}</div>
          <div class="field"><label for="area_en">${t('المنطقة بالإنجليزية', 'Area in English')}</label>
            <input id="area_en" name="area_en" class="input" dir="ltr" lang="en" maxlength="60" value="${v.area_en ?? ''}">${fieldError(errors, 'area_en')}</div>
          <div class="field"><label for="description_en">${t('الوصف بالإنجليزية', 'Description in English')}</label>
            <textarea id="description_en" name="description_en" class="textarea" dir="ltr" lang="en" maxlength="2000">${v.description_en ?? ''}</textarea></div>
          <div class="field"><label for="rules_en">${t('القواعد بالإنجليزية', 'House rules in English')}</label>
            <textarea id="rules_en" name="rules_en" class="textarea" dir="ltr" lang="en" maxlength="1000">${v.rules_en ?? ''}</textarea></div>
        </details>

        <div id="form-error"></div>
        <div class="row">
          <button class="btn btn-primary btn-lg" type="submit">${isNew ? t('حفظ والمتابعة لإضافة الصور', 'Save and add photos') : t('حفظ التغييرات', 'Save changes')}</button>
        </div>
      </form>

      ${!isNew ? html`
        <section class="section card" id="photos">
          <div class="row-between mb-1">
            <h3 class="mb-0">${icon('camera')} ${t('الصور', 'Photos')} <span class="tiny">(${photos.length}/${config.maxPhotos})</span></h3>
            <span class="tiny">${t('الصورة الأولى هي صورة الغلاف. أضف ', 'The first photo is the cover. Add at least ')}${config.minPhotos}${t(' صور على الأقل.', ' photos.')}</span>
          </div>
          <div class="photo-grid" id="photo-grid">
            ${photos.map((p, i) => html`
              <div class="photo-tile" data-photo="${p.id}">
                <img src="${photoUrl(p.path)}" alt="${t('صورة ', 'Photo ')}${i + 1}">
                ${i === 0 ? html`<span class="badge badge-solid cover-flag">${t('الغلاف', 'Cover')}</span>` : ''}
                <div class="tools">
                  ${i > 0 ? html`<button type="button" data-photo-action="cover" data-id="${p.id}">${t('اجعلها الغلاف', 'Make cover')}</button>` : html`<span></span>`}
                  <button type="button" data-photo-action="delete" data-id="${p.id}" aria-label="${t('حذف الصورة', 'Delete photo')}">${icon('trash', 'icon-sm')}</button>
                </div>
              </div>`)}
            ${photos.length < config.maxPhotos ? html`
              <label class="upload-tile" id="upload-tile">
                ${icon('plus')}<span>${t('إضافة صور', 'Add photos')}</span>
                <input type="file" id="photo-input" accept="image/jpeg,image/png,image/webp" multiple>
              </label>` : ''}
          </div>
          <p class="tiny mt-1 mb-0">${t('نصيحة: صوّر في ضوء النهار، وأضف صوراً للغرفة والسرير والحمام والمطبخ ومدخل المبنى.', 'Tip: shoot in daylight, and add photos of the room, bed, bathroom, kitchen and building entrance.')}</p>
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
        <h3>${t('الخطوة الأخيرة: الإرسال للمراجعة', 'Last step: send for review')}</h3>
        <p class="muted">${enough ? t('كل شيء جاهز. يراجع فريق سكن الإعلان عادةً خلال يوم عمل.', 'All set. The Sakan team usually reviews listings within one working day.') : `${t('أضف ', 'Add ')}${config.minPhotos - n}${t(' صور أخرى على الأقل قبل الإرسال.', ' more photos before sending.')}`}</p>
        <div class="row">
          <button class="btn btn-accent btn-lg" data-action="submit" ${enough ? '' : 'disabled'}>${t('إرسال للمراجعة', 'Send for review')}</button>
          ${isAdmin ? html`<button class="btn btn-primary btn-lg" data-action="publish" ${enough ? '' : 'disabled'}>${t('نشر مباشرة (مشرف)', 'Publish now (admin)')}</button>` : ''}
        </div>`;
    }
    if (s === 'pending') {
      return html`<h3>${t('قيد المراجعة', 'In review')}</h3>
        <div class="row">
          ${isAdmin ? html`<button class="btn btn-primary" data-action="publish">${t('نشر الإعلان', 'Publish')}</button>` : ''}
          <button class="btn btn-ghost" data-action="withdraw">${t('سحب من المراجعة للتعديل', 'Withdraw to edit')}</button>
        </div>`;
    }
    if (s === 'published') {
      return html`<h3>${t('الإعلان منشور', 'Listing is live')}</h3><p class="muted">${t('يمكنك إيقافه مؤقتاً متى شئت، مثلاً في العطلة.', 'You can pause it any time, for example during holidays.')}</p>
        <div class="row"><a class="btn btn-secondary" href="#/listing/${listing.id}">${t('عرض الإعلان', 'View listing')}</a>
          <a class="btn btn-ghost" href="#/owner/listings/${listing.id}/calendar">${icon('calendar')} ${t('إدارة التقويم', 'Manage calendar')}</a>
          <button class="btn btn-ghost" data-action="pause">${icon('pause')} ${t('إيقاف مؤقت', 'Pause')}</button></div>`;
    }
    return html`<h3>${t('الإعلان متوقف مؤقتاً', 'Listing paused')}</h3><p class="muted">${t('لا يظهر للطلاب حتى تعيد تفعيله.', 'Students cannot see it until you reactivate it.')}</p>
      <button class="btn btn-primary" data-action="resume">${icon('play')} ${t('إعادة التفعيل', 'Reactivate')}</button>`;
  }

  draw();

  el.addEventListener('submit', async (e) => {
    if (e.target.id !== 'listing-form') return;
    e.preventDefault();
    const d = formData(e.target);
    const res = validateListing(d);
    errors = res.errors;
    if (isNew && isAdmin && !d.owner_id) errors.owner_id = t('اختر المالك.', 'Choose the owner.');
    if (Object.keys(errors).length) {
      Object.assign(v, res.value, { amenities: res.value.amenities });
      draw();
      $('.error', el)?.closest('.field')?.querySelector('input,select,textarea')?.focus();
      return toastError(t('راجع الحقول المظلّلة.', 'Check the highlighted fields.'));
    }
    await busy(e.submitter, async () => {
      try {
        if (isNew) {
          const created = await createListing(isAdmin ? d.owner_id : session.user.id, res.value, 'draft');
          toastSuccess(t('تم الحفظ. أضف الصور الآن.', 'Saved. Now add photos.'));
          navigate(`/owner/listings/${created.id}/edit`);
        } else {
          listing = { ...listing, ...(await updateListing(listing.id, res.value)) };
          Object.assign(v, listing);
          toastSuccess(t('تم حفظ التغييرات', 'Changes saved'));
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
    tile.innerHTML = `<div class="spinner" style="margin:0"></div><span>${t('جارٍ الرفع…', 'Uploading…')}</span>`;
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
    if (failed) toastError(`${t('تعذّر رفع ', 'Could not upload ')}${failed}${t(' صورة. تأكد أنها صور JPG أو PNG.', ' photo(s). Make sure they are JPG or PNG.')}`);
    else toastSuccess(t('تم رفع الصور', 'Photos uploaded'));
    draw();
  });

  el.addEventListener('click', async (e) => {
    const pa = e.target.closest('[data-photo-action]');
    if (pa) {
      const id = pa.dataset.id;
      try {
        if (pa.dataset.photoAction === 'delete') {
          if (!(await confirmDialog({ title: t('حذف الصورة؟', 'Delete this photo?'), confirm: t('حذف', 'Delete'), danger: true }))) return;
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
          pending: t('أُرسل الإعلان للمراجعة. سنعلمك فور نشره.', 'Sent for review. We will let you know when it is live.'), published: t('الإعلان منشور', 'Listing is live'), draft: t('سُحب الإعلان من المراجعة', 'Withdrawn from review'), paused: t('تم إيقاف الإعلان مؤقتاً', 'Listing paused'),
        }[next]);
        if (next === 'pending' && !isAdmin) return navigate('/owner/listings');
        refresh();
      } catch (err) { toastError(errorMessage(err)); }
    });
  });
}
