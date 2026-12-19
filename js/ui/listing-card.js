import { html } from '../lib/html.js';
import { icon } from './icons.js';
import { photo, rating } from './common.js';
import { money, GENDERS, LISTING_TYPES, distanceLabel } from '../lib/format.js';
import { photoUrl } from '../services/listings.js';

export function listingCard(l, { fav = null, query = '' } = {}) {
  const genderBadge = l.gender !== 'any' ? html`<span class="badge">${GENDERS[l.gender]}</span>` : '';
  return html`
    <article class="listing-card" data-listing="${l.id}">
      <a href="#/listing/${l.id}${query}" style="color:inherit;text-decoration:none;display:block">
        <div class="cover">
          ${photo(photoUrl(l.cover_path), l.title)}
          <div class="badges">${l.owner_verified ? html`<span class="badge badge-olive">${icon('shield', 'icon-sm')} موثّق</span>` : ''}${genderBadge}</div>
        </div>
        <div class="body">
          <h3>${l.title}</h3>
          <div class="meta">${icon('pin', 'icon-sm')} ${l.area}، ${l.city} · ${LISTING_TYPES[l.type]}</div>
          ${l.distance_m != null ? html`<div class="meta">${distanceLabel(l.distance_m)}</div>` : ''}
          <div class="foot">
            <span class="price">${money(l.price_night)} <small>/ ليلة</small></span>
            ${rating(l.rating_avg, l.rating_count)}
          </div>
        </div>
      </a>
      ${fav !== null ? html`
        <button class="fav-btn" type="button" data-action="fav" data-id="${l.id}" aria-pressed="${fav}"
          aria-label="${fav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}">${icon('heart')}</button>` : ''}
    </article>`;
}
