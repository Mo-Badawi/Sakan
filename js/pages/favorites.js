import { html, render, $ } from '../lib/html.js';
import { spinner, empty, errorState } from '../ui/common.js';
import { listingCard } from '../ui/listing-card.js';
import { favoriteListings, toggleFavorite } from '../services/favorites.js';
import { session } from '../lib/session.js';
import { errorMessage } from '../lib/errors.js';
import { toastError } from '../ui/toast.js';

export default async function favorites({ el }) {
  render(el, html`<div class="page-head"><h1>المفضلة</h1></div><div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await favoriteListings(session.user.id); } catch (err) { return render(body, errorState(errorMessage(err))); }
  const visible = rows.filter((l) => l.status === 'published');
  render(body, visible.length
    ? html`<div class="grid grid-cards">${visible.map((l) => listingCard(l, { fav: true }))}</div>`
    : empty({ title: 'لا توجد سكنات محفوظة', body: 'اضغط على القلب في أي إعلان لحفظه هنا.', iconName: 'heart', action: html`<a class="btn btn-primary" href="#/">تصفّح السكنات</a>` }));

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
