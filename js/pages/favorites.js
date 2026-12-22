import { html, render, $ } from '../lib/html.js';
import { spinner, empty, errorState } from '../ui/common.js';
import { listingCard } from '../ui/listing-card.js';
import { favoriteListings, toggleFavorite } from '../services/favorites.js';
import { session } from '../lib/session.js';
import { errorMessage } from '../lib/errors.js';
import { toastError } from '../ui/toast.js';
import { t } from '../lib/i18n.js';

export default async function favorites({ el }) {
  render(el, html`<div class="page-head"><h1>${t('المفضلة', 'Saved')}</h1></div><div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await favoriteListings(session.user.id); } catch (err) { return render(body, errorState(errorMessage(err))); }
  const visible = rows.filter((l) => l.status === 'published');
  render(body, visible.length
    ? html`<div class="grid grid-cards">${visible.map((l) => listingCard(l, { fav: true }))}</div>`
    : empty({ title: t('لا توجد سكنات محفوظة', 'No saved places yet'), body: t('اضغط على القلب في أي إعلان لحفظه هنا.', 'Tap the heart on any listing to save it here.'), iconName: 'heart', action: html`<a class="btn btn-primary" href="#/">${t('تصفّح السكنات', 'Browse places')}</a>` }));

  body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action="fav"]');
    if (!b) return;
    e.preventDefault();
    try {
      await toggleFavorite(session.user.id, b.dataset.id, false);
      b.closest('.listing-card').remove();
    } catch (err) { toastError(errorMessage(err)); }
  });
}
