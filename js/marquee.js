// A repeating native scroll surface. Clones reuse the same eight existing assets;
// they are hidden from assistive technology. Animation runs only when visible.
export function initMarquee(language) {
  const rail = document.getElementById('recentPhotos');
  const track = rail.querySelector('.cinta-track');
  const toggle = document.getElementById('marqueeToggle');
  const label = document.getElementById('marqueeLabel');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, inView = false, hovered = false, focused = false;
  let dragging = null, frame = 0, timer = 0, previous = 0, remainder = 0;
  let glideFrame = 0;
  let cycle = 0, manualUntil = 0;
  const originals = [...track.children];
  // The same eight sources are loaded once by the browser, so a fast swipe
  // cannot outrun lazy loading when it lands in another repeat.
  originals.forEach(img => { img.loading = 'eager'; });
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
    rail.scrollLeft = center(cycle + phase * cycle);
  }
  function center(position) {
    const low = Math.floor(cycle / 2);
    return low + ((position - low) % cycle + cycle) % cycle;
  }
  // Wrap BEFORE writing to the native scroll surface, even for large deltas.
  // A gesture never reaches the actual end of the repeated track.
  function move(delta) {
    if (cycle) rail.scrollLeft = center(rail.scrollLeft + delta);
  }
  function normalize() {
    if (!cycle) return;
    const current = rail.scrollLeft;
    const low = Math.floor(cycle / 2);
    if (current < low || current >= low + cycle) rail.scrollLeft = center(current);
  }
  function cancelGlide() {
    cancelAnimationFrame(glideFrame);
    glideFrame = 0;
  }
  function glide(velocity) {
    cancelGlide();
    if (motion.matches || Math.abs(velocity) < .05) return;
    let last = performance.now();
    function coast(now) {
      const dt = Math.min(now - last, 40);
      last = now;
      move(velocity * dt);
      velocity *= Math.exp(-dt / 150);
      if (Math.abs(velocity) > .03 && inView && !document.hidden) {
        glideFrame = requestAnimationFrame(coast);
      } else {
        glideFrame = 0;
        manual();
      }
    }
    glideFrame = requestAnimationFrame(coast);
  }
  measure();
  new ResizeObserver(measure).observe(rail);
  rail.addEventListener('scroll', normalize, {passive:true});
  function isActive() {
    return !paused && inView && !document.hidden && !hovered && !focused && !dragging && !glideFrame;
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
      if (step) { move(step); remainder -= step; }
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
  toggle.addEventListener('click', () => { paused = !paused; cancelGlide(); sync(); schedule(); });
  motion.addEventListener('change', e => { if (e.matches) { paused = true; cancelGlide(); } sync(); schedule(); });
  rail.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovered = true; schedule(); } });
  rail.addEventListener('pointerleave', () => { hovered = false; manual(); });
  rail.addEventListener('focusin', () => { focused = true; schedule(); });
  rail.addEventListener('focusout', () => { focused = false; manual(); });
  rail.addEventListener('wheel', e => {
    cancelGlide();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || (e.shiftKey && e.deltaY)) {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rail.clientWidth : 1;
      move((e.deltaX || e.deltaY) * unit);
    }
    manual();
  }, {passive:false});
  rail.addEventListener('keydown', manual);
  // Native vertical scrolling and pinch zoom remain available, but horizontal
  // swipes are driven by a single pointer handler (no competing iOS momentum).
  rail.addEventListener('pointerdown', e => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    cancelGlide();
    dragging = {id:e.pointerId, x:e.clientX, y:e.clientY, last:performance.now(),
      velocity:0, active:e.pointerType === 'mouse'};
    if (dragging.active) {
      rail.setPointerCapture(e.pointerId);
      rail.classList.add('dragging');
    }
    schedule();
  });
  rail.addEventListener('pointermove', e => {
    if (!dragging || dragging.id !== e.pointerId) return;
    const now = performance.now();
    const dx = dragging.x - e.clientX;
    if (!dragging.active) {
      const dy = dragging.y - e.clientY;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 6) return;
      if (Math.abs(dx) < 6) return;
      dragging.active = true;
      rail.setPointerCapture(e.pointerId);
      rail.classList.add('dragging');
    }
    if (e.cancelable) e.preventDefault();
    move(dx);
    dragging.velocity = Math.max(-3, Math.min(3, dx / Math.max(now - dragging.last, 8)));
    dragging.x = e.clientX;
    dragging.last = now;
  }, {passive:false});
  function end(e) {
    if (!dragging || dragging.id !== e.pointerId) return;
    const velocity = e.type === 'pointerup' && dragging.active &&
      performance.now() - dragging.last < 100 ? dragging.velocity : 0;
    dragging = null;
    rail.classList.remove('dragging');
    glide(velocity);
    manual();
  }
  rail.addEventListener('pointerup', end);
  rail.addEventListener('pointercancel', end);
  rail.addEventListener('lostpointercapture', end);
  document.querySelectorAll('[data-scroll]').forEach(button => {
    button.addEventListener('click', () => {
      cancelGlide();
      move(Number(button.dataset.scroll) * Math.min(rail.clientWidth * .65,cycle * .4));
      manual();
    });
  });
  new IntersectionObserver(entries => { inView = entries[0].isIntersecting; schedule(); }, {threshold:.05}).observe(rail);
  document.addEventListener('visibilitychange', schedule);
  document.querySelector('.cinta-controls').hidden = false;
  sync();
}
