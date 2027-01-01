export function initGallery(language) {
  const filters = document.getElementById('galleryFilters');
  const items = [...document.querySelectorAll('#publicGallery .gallery-item')];
  const dialog = document.getElementById('photoDialog');
  const photo = document.getElementById('dialogPhoto');
  const caption = document.getElementById('dialogCaption');
  let current = null, trigger = null;
  const visible = () => items.filter(item => !item.hidden);
  function show(item) {
    const image = item.querySelector('img');
    current = item;
    photo.src = image.src;
    photo.alt = image.alt;
    caption.textContent = image.alt;
  }
  function move(direction) {
    const list = visible();
    const index = list.indexOf(current);
    show(list[(index + direction + list.length) % list.length]);
  }
  filters.hidden = false;
  filters.addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    const filter = button.dataset.filter;
    filters.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    items.forEach(item => { item.hidden = filter !== 'all' && item.dataset.category !== filter; });
  });
  if (typeof dialog.showModal !== 'function') return;
  items.forEach(item => item.querySelector('a').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    trigger = event.currentTarget;
    show(item);
    dialog.showModal();
    document.documentElement.classList.add('dialog-open');
  }));
  document.getElementById('photoPrev').addEventListener('click', () => move(-1));
  document.getElementById('photoNext').addEventListener('click', () => move(1));
  document.getElementById('photoClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('dialog-open');
    photo.removeAttribute('src');
    trigger?.focus({preventScroll:true});
  });
  language.events.addEventListener('change', () => { if (dialog.open && current) show(current); });
}
