// A repeating native scroll surface. Clones reuse the same eight existing assets;
// they are hidden from assistive technology. Animation runs only when visible.
export function initMarquee(language) {
  const rail = document.getElementById('recentPhotos');
  const track = rail.querySelector('.cinta-track');
  const toggle = document.getElementById('marqueeToggle');
  const label = document.getElementById('marqueeLabel');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, inView = false, hovered = false, focused = false;
  let dragging = null, touching = false, frame = 0, timer = 0, previous = 0, remainder = 0;
  let cycle = 0, manualUntil = 0;
  const originals = [...track.children];
  for (let copy = 0; copy < 2; copy++) {
    originals.forEach(img => {
      const clone = img.cloneNode(true);
      clone.alt = '';
      clone.setAttribute('aria-hidden', 'true');
      track.append(clone);
    });
  }
  rail.classList.add('loop-ready');
  function measure() {
    const next = track.children[originals.length].offsetLeft - track.children[0].offsetLeft;
    if (!next) return;
    const phase = cycle ? ((rail.scrollLeft % cycle) + cycle) % cycle / cycle : 0;
    cycle = next;
    rail.scrollLeft = cycle + phase * cycle;
  }
  function normalize() {
    if (!cycle) return;
    if (rail.scrollLeft < cycle * .5) rail.scrollLeft += cycle;
    else if (rail.scrollLeft >= cycle * 1.5) rail.scrollLeft -= cycle;
  }
  measure();
  new ResizeObserver(measure).observe(rail);
  rail.addEventListener('scroll', normalize, {passive:true});
  function isActive() {
    return !paused && inView && !document.hidden && !hovered && !focused && !dragging && !touching;
  }
  function stop() {
    cancelAnimationFrame(frame); frame = 0; previous = 0;
    clearTimeout(timer); timer = 0;
  }
  function schedule() {
    stop();
    if (!isActive()) return;
    const wait = manualUntil - performance.now();
    if (wait > 0) { timer = setTimeout(schedule, wait); return; }
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (!isActive()) return;
    if (previous) {
      remainder += Math.min(now - previous, 50) * .026;
      const step = Math.floor(remainder);
      if (step) { rail.scrollLeft += step; remainder -= step; normalize(); }
    }
    previous = now;
    frame = requestAnimationFrame(tick);
  }
  function manual() { manualUntil = performance.now() + 2500; schedule(); }
  function sync() {
    toggle.setAttribute('aria-pressed', String(paused));
    label.textContent = paused ? (language.current === 'es' ? 'Reanudar' : 'Resume') : (language.current === 'es' ? 'Pausar' : 'Pause');
  }
  language.events.addEventListener('change', sync);
  toggle.addEventListener('click', () => { paused = !paused; sync(); schedule(); });
  motion.addEventListener('change', e => { if (e.matches) paused = true; sync(); schedule(); });
  rail.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovered = true; schedule(); } });
  rail.addEventListener('pointerleave', () => { hovered = false; manual(); });
  rail.addEventListener('focusin', () => { focused = true; schedule(); });
  rail.addEventListener('focusout', () => { focused = false; manual(); });
  rail.addEventListener('wheel', manual, {passive:true});
  rail.addEventListener('keydown', manual);
  rail.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button === 0) {
      dragging = {id:e.pointerId, x:e.clientX};
      rail.setPointerCapture(e.pointerId);
      rail.classList.add('dragging');
    } else if (e.pointerType !== 'mouse') touching = true;
    schedule();
  });
  rail.addEventListener('pointermove', e => {
    if (!dragging || dragging.id !== e.pointerId) return;
    rail.scrollLeft += dragging.x - e.clientX;
    dragging.x = e.clientX;
    normalize();
  });
  function end(e) {
    if (dragging?.id === e.pointerId) { dragging = null; rail.classList.remove('dragging'); }
    touching = false;
    manual();
  }
  rail.addEventListener('pointerup', end);
  rail.addEventListener('pointercancel', end);
  rail.addEventListener('lostpointercapture', end);
  document.querySelectorAll('[data-scroll]').forEach(button => {
    button.addEventListener('click', () => {
      rail.scrollBy({left:Number(button.dataset.scroll) * Math.min(rail.clientWidth * .65,cycle * .4), behavior:'instant'});
      normalize(); manual();
    });
  });
  new IntersectionObserver(entries => { inView = entries[0].isIntersecting; schedule(); }, {threshold:.05}).observe(rail);
  document.addEventListener('visibilitychange', schedule);
  document.querySelector('.cinta-controls').hidden = false;
  sync();
}
