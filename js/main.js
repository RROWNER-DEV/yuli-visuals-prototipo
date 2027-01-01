import { initLanguage } from './language.js';
import { initBooking } from './booking.js';

const language = initLanguage();
initBooking(language);
document.documentElement.classList.add('enhanced');

const menu = document.getElementById('menuBtn');
const nav = document.getElementById('mainNav');
menu.hidden = false;
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', (event) => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});

const theme = document.getElementById('themeBtn');
function syncTheme() {
  theme.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
  document.querySelector('meta[name="theme-color"]').content =
    document.documentElement.dataset.theme === 'dark' ? '#16130f' : '#ebe8e2';
}
syncTheme();
theme.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('yuli-theme', next); } catch { /* Session-only preference. */ }
  syncTheme();
});

const photos = document.getElementById('recentPhotos');
document.querySelectorAll('[data-scroll]').forEach(button => {
  button.addEventListener('click', () => photos.scrollBy({
    left: Number(button.dataset.scroll) * photos.clientWidth * .8,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  }));
});
// Allow only one portfolio video to play at a time.
const videos = [...document.querySelectorAll('video')];
videos.forEach(video => video.addEventListener('play', () => {
  videos.forEach(other => { if (other !== video) other.pause(); });
}));
