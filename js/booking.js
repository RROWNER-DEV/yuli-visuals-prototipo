const messages = {
  es: { hello: 'Hola Yuli', name: ', soy ', request: 'Quiero información para reservar: ', date: 'Fecha tentativa: ', package: 'Paquete: ', copied: '¡Copiado!', failed: 'No se pudo copiar automáticamente. Selecciona y copia el mensaje manualmente.' },
  en: { hello: 'Hi Yuli', name: ", I'm ", request: "I'd like info to book: ", date: 'Tentative date: ', package: 'Package: ', copied: 'Copied!', failed: 'Could not copy automatically. Select and copy the message manually.' },
};

export function initBooking(language) {
  const form = document.getElementById('bookingForm');
  const result = document.getElementById('bookingResult');
  const text = document.getElementById('bookingText');
  const status = document.getElementById('copyStatus');
  const type = document.getElementById('bk-type');
  const date = document.getElementById('bk-date');
  const name = document.getElementById('bk-name');
  const idea = document.getElementById('bk-msg');
  const packageBox = document.getElementById('selectedPackage');
  const packageName = document.getElementById('packageName');
  let selected = null;
  function updatePackage() {
    packageBox.hidden = !selected;
    packageName.textContent = selected?.textContent.trim() || '';
    if (!result.hidden) render();
  }
  document.querySelectorAll('[data-package-type]').forEach(link => link.addEventListener('click', () => {
    type.value = link.dataset.packageType;
    selected = link.closest('.price-card').querySelector('h3');
    updatePackage();
  }));
  type.addEventListener('change', () => { selected = null; updatePackage(); });
  document.getElementById('clearPackage').addEventListener('click', () => { selected = null; updatePackage(); });
  function render() {
    const m = messages[language.current];
    const lines = [
      m.hello + (name.value.trim() ? m.name + name.value.trim() : '') + '.',
      m.request + type.selectedOptions[0].textContent.trim() + '.',
    ];
    if (selected) lines.push(m.package + selected.textContent.trim() + ".");
    if (date.value) {
      // Parse as a local calendar date, not UTC midnight.
      const [year, month, day] = date.value.split('-').map(Number);
      const formatted = new Intl.DateTimeFormat(language.current === 'es' ? 'es-US' : 'en-US', {dateStyle:'long'}).format(new Date(year, month - 1, day));
      lines.push(m.date + formatted + '.');
    }
    if (idea.value.trim()) lines.push(idea.value.trim());
    text.value = lines.join('\n');
    status.textContent = '';
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    render();
    result.hidden = false;
    text.focus({preventScroll:true});
    result.scrollIntoView({block:'nearest', behavior:'auto'});
  });
  form.addEventListener('input', () => { if (!result.hidden) render(); });
  language.events.addEventListener('change', updatePackage);
  document.getElementById('copyBtn').addEventListener('click', async () => {
    let copied = false;
    try { await navigator.clipboard.writeText(text.value); copied = true; } catch {
      text.focus();
      text.select();
      try { copied = document.execCommand('copy'); } catch { /* Manual selection remains available. */ }
    }
    status.textContent = messages[language.current][copied ? 'copied' : 'failed'];
  });
  form.querySelector('[type="submit"]').disabled = false;
}
