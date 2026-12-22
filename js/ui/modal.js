// Accessible dialogs built on <dialog>. Each helper resolves with the user's answer.
import { html, render } from '../lib/html.js';
import { t } from '../lib/i18n.js';

function open(tpl, { onSubmit } = {}) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    render(dlg, tpl);
    document.body.append(dlg);
    let result = null;
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
      const btn = e.target.closest('[data-close]');
      if (btn) dlg.close();
    });
    const form = dlg.querySelector('form');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = onSubmit ? onSubmit(form) : true;
      if (value === undefined) return; // validation failed, keep open
      result = value;
      dlg.close();
    });
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    dlg.showModal();
    dlg.querySelector('[autofocus]')?.focus();
  });
}

export function confirmDialog({ title, body = '', confirm = t('تأكيد', 'Confirm'), cancel = t('تراجع', 'Cancel'), danger = false }) {
  return open(html`
    <form method="dialog">
      <div class="modal-body"><h2>${title}</h2>${body ? html`<p class="muted">${body}</p>` : ''}</div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close>${cancel}</button>
        <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" autofocus>${confirm}</button>
      </div>
    </form>`).then((r) => r === true);
}

export function promptDialog({ title, body = '', label, placeholder = '', confirm = t('إرسال', 'Send'), required = false, danger = false, multiline = true }) {
  return open(html`
    <form method="dialog" novalidate>
      <div class="modal-body">
        <h2>${title}</h2>
        ${body ? html`<p class="muted">${body}</p>` : ''}
        <div class="field">
          <label for="prompt-input">${label}</label>
          ${multiline
            ? html`<textarea id="prompt-input" name="value" class="textarea" maxlength="300" placeholder="${placeholder}" autofocus></textarea>`
            : html`<input id="prompt-input" name="value" class="input" maxlength="300" placeholder="${placeholder}" autofocus>`}
          <span class="error" hidden>${t('هذا الحقل مطلوب.', 'This field is required.')}</span>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close>${t('تراجع', 'Cancel')}</button>
        <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${confirm}</button>
      </div>
    </form>`, {
    onSubmit(form) {
      const v = form.value.value.trim();
      if (required && !v) { form.querySelector('.error').hidden = false; return undefined; }
      return { value: v };
    },
  }).then((r) => (r ? r.value : null));
}
