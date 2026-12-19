import { html, render } from '../lib/html.js';
import { empty } from '../ui/common.js';

export default function notFound({ el }) {
  render(el, empty({ title: 'الصفحة غير موجودة', body: 'ربما تغيّر الرابط.', iconName: 'search',
    action: html`<a class="btn btn-primary" href="#/">الصفحة الرئيسية</a>` }));
}
