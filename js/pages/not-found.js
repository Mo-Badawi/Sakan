import { html, render } from '../lib/html.js';
import { empty } from '../ui/common.js';
import { t } from '../lib/i18n.js';

export default function notFound({ el }) {
  render(el, empty({ title: t('الصفحة غير موجودة', 'Page not found'), body: t('ربما تغيّر الرابط.', 'The link may have changed.'), iconName: 'search',
    action: html`<a class="btn btn-primary" href="#/">${t('الصفحة الرئيسية', 'Home')}</a>` }));
}
