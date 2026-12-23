import { html } from '../lib/html.js';
import { icon } from './icons.js';
import { photo, rating, demoBadge } from './common.js';
import { listingTitle, listingArea } from '../lib/l10n.js';
import { money, GENDERS, LISTING_TYPES, distanceLabel, cardCity } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { photoUrl } from '../services/listings.js';

export function listingCard(l, { fav = null, query = '' } = {}) {
  const title = listingTitle(l);
  const genderBadge = l.gender !== 'any' ? html`<span class="badge">${GENDERS[l.gender]}</span>` : '';
  return html`
    <article class="listing-card" data-listing="${l.id}">
      <a class="listing-link" href="#/listing/${l.id}${query}">
        <div class="cover">
          ${photo(photoUrl(l.cover_path), title)}
          <div class="badges">${l.is_demo ? demoBadge() : ''}${l.owner_verified ? html`<span class="badge badge-primary">${icon('shield', 'icon-sm')} ${t('موثّق', 'Verified')}</span>` : ''}${genderBadge}</div>
        </div>
        <div class="body">
          <h3 title="${title}">${title}</h3>
          <div class="meta">${icon('pin', 'icon-sm')}<span>${listingArea(l)}${t('، ', ', ')}${cardCity(l)}</span></div>
          <div class="meta">${icon('building', 'icon-sm')}<span>${LISTING_TYPES[l.type]}${l.distance_m != null ? html` · ${distanceLabel(l.distance_m)}` : ''}</span></div>
          <div class="foot">
            <span class="price">${money(l.price_night)} <small>/ ${t('ليلة', 'night')}</small></span>
            ${rating(l.rating_avg, l.rating_count)}
          </div>
        </div>
      </a>
      ${fav !== null ? html`
        <button class="fav-btn" type="button" data-action="fav" data-id="${l.id}" aria-pressed="${fav}"
          aria-label="${fav ? t('إزالة من المفضلة', 'Remove from saved') : t('إضافة إلى المفضلة', 'Save')}">${icon('heart')}</button>` : ''}
    </article>`;
}
