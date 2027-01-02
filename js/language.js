import { translations } from './translations.js';

const meta = {
  title: 'Yuli Visuals | Photography & content in Allentown, PA',
  description: 'Yuli Visuals — Photography, video and content creation in Allentown and the Lehigh Valley, PA. Sessions, weddings, events and content for businesses. Book your session.',
  ogDescription: 'Photography and content for your moments and your business. Allentown · Lehigh Valley, PA. Book your session.'
};

export function initLanguage() {
  const records = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement.closest('script,style,noscript') || !node.nodeValue.trim()) continue;
    records.push({ node, original: node.nodeValue });
  }
  const attributes = [...document.querySelectorAll('[placeholder],[alt],[aria-label]')].flatMap(element =>
    ['placeholder', 'alt', 'aria-label'].filter(key => element.hasAttribute(key))
      .map(key => ({element, key, original: element.getAttribute(key)}))
  );
  const description = document.querySelector('meta[name="description"]');
  const ogDescription = document.querySelector('meta[property="og:description"]');
  const original = {title: document.title, description: description.content, ogDescription: ogDescription.content};
  const buttons = [...document.querySelectorAll('[data-lang-btn]')];
  const events = new EventTarget();
  let current = 'es';
  function translate(text) {
    if (current !== 'en') return text;
    const key = text.trim().replace(/\s+/g, ' ');
    if (!Object.hasOwn(translations, key)) return text;
    const [, before, after] = text.match(/^(\s*)[\s\S]*?(\s*)$/);
    return before + translations[key] + after;
  }
  function apply(value) {
    current = value === 'en' ? 'en' : 'es';
    document.documentElement.lang = current;
    records.forEach(({node, original}) => { node.nodeValue = translate(original); });
    attributes.forEach(({element,key,original}) => element.setAttribute(key, translate(original)));
    const localized = current === 'en' ? meta : original;
    document.title = localized.title;
    description.content = localized.description;
    ogDescription.content = localized.ogDescription;
    buttons.forEach(button => {
      const selected = button.dataset.langBtn === current;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    try { localStorage.setItem('yuli-lang', current); } catch { /* Optional. */ }
    events.dispatchEvent(new Event('change'));
  }
  buttons.forEach(button => button.addEventListener('click', () => apply(button.dataset.langBtn)));
  let initial = navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'es';
  try {
    const saved = localStorage.getItem('yuli-lang');
    if (saved === 'es' || saved === 'en') initial = saved;
  } catch { /* Use browser language. */ }
  apply(initial);
  return {get current() { return current; }, events};
}
