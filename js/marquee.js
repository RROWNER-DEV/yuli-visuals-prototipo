// A continuous repeating track, with an independent visual position.
// The browser never scrolls the enhanced rail horizontally; vertical page
// gestures and pinch zoom remain native. Touch and mouse have separate handlers.
export function initMarquee(language) {
  const rail = document.getElementById('recentPhotos');
  const track = rail.querySelector('.cinta-track');
  const toggle = document.getElementById('marqueeToggle');
  const label = document.getElementById('marqueeLabel');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, inView = false, hovered = false, focused = false;
  let gesture = null, frame = 0, timer = 0, previous = 0, glideFrame = 0;
  let cycle = 0, position = 0, manualUntil = 0;

  const originals = [...track.children];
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

  function render(value) {
    if (!cycle) return;
    const low = cycle / 2;
    position = low + ((value - low) % cycle + cycle) % cycle;
    track.style.transform = 'translate3d(' + (-position) + 'px,0,0)';
  }
  function move(delta) { render(position + delta); }
  function measure() {
    const next = track.children[originals.length].offsetLeft - track.children[0].offsetLeft;
    if (!next || next === cycle) return;
    const phase = cycle ? ((position % cycle) + cycle) % cycle / cycle : 0;
    cycle = next;
    render(cycle + phase * cycle);
  }
  measure();
  new ResizeObserver(measure).observe(rail);

  function cancelGlide() { cancelAnimationFrame(glideFrame); glideFrame = 0; }
  function isActive() {
    return !paused && inView && !document.hidden && !hovered && !focused && !gesture && !glideFrame;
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
    if (previous) move(Math.min(now - previous, 50) * .026);
    previous = now;
    frame = requestAnimationFrame(tick);
  }
  function manual() { manualUntil = performance.now() + 2500; schedule(); }
  function glide(velocity) {
    cancelGlide();
    if (motion.matches || Math.abs(velocity) < .05 || !inView || document.hidden) return;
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
  function sync() {
    toggle.setAttribute('aria-pressed', String(paused));
    label.textContent = paused ? (language.current === 'es' ? 'Reanudar' : 'Resume') : (language.current === 'es' ? 'Pausar' : 'Pause');
  }
  language.events.addEventListener('change', sync);
  toggle.addEventListener('click', () => { paused = !paused; cancelGlide(); sync(); schedule(); });
  motion.addEventListener('change', e => { if (e.matches) { paused = true; cancelGlide(); } sync(); schedule(); });
  rail.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovered = true; schedule(); } });
  rail.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovered = false; manual(); } });
  rail.addEventListener('focusin', () => { focused = true; schedule(); });
  rail.addEventListener('focusout', () => { focused = false; manual(); });

  function start(kind, id, x, y, active = false) {
    if (gesture) return;
    cancelGlide();
    gesture = {kind,id,x,y,last:performance.now(),velocity:0,active};
    if (active) rail.classList.add('dragging');
    schedule();
  }
  function drag(x, y, event) {
    if (!gesture) return;
    const dx = gesture.x - x, dy = gesture.y - y;
    if (!gesture.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) { finish(false); return; }
      gesture.active = true;
      rail.classList.add('dragging');
    }
    if (event.cancelable) event.preventDefault();
    const now = performance.now();
    move(dx);
    gesture.velocity = Math.max(-3, Math.min(3, dx / Math.max(now - gesture.last, 8)));
    gesture.x = x; gesture.y = y; gesture.last = now;
  }
  function finish(inertia) {
    if (!gesture) return;
    const velocity = inertia && gesture.active && performance.now() - gesture.last < 100 ? gesture.velocity : 0;
    gesture = null;
    rail.classList.remove('dragging');
    glide(velocity);
    manual();
  }

  // TouchEvents work directly on Safari without transferring implicit pointer
  // capture between the photo and the rail. A horizontal drag follows every
  // finger move, not a single event; vertical scroll and multi-touch are free.
  rail.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { finish(false); return; }
    const t = e.changedTouches[0];
    start('touch', t.identifier, t.clientX, t.clientY);
  }, {passive:true});
  rail.addEventListener('touchmove', e => {
    if (gesture?.kind !== 'touch') return;
    if (e.touches.length !== 1) { finish(false); return; }
    const t = Array.from(e.touches).find(t => t.identifier === gesture.id);
    if (t) drag(t.clientX, t.clientY, e);
  }, {passive:false});
  function touchEnd(e) {
    if (gesture?.kind === 'touch' && Array.from(e.changedTouches).some(t => t.identifier === gesture.id)) {
      finish(e.type === 'touchend');
    }
  }
  rail.addEventListener('touchend', touchEnd, {passive:true});
  rail.addEventListener('touchcancel', touchEnd, {passive:true});

  // Pointer capture is used only for mouse/pen, never for touch.
  rail.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.pointerType === 'touch' || e.button !== 0) return;
    start('pointer',e.pointerId,e.clientX,e.clientY,true);
    rail.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  rail.addEventListener('pointermove', e => {
    if (gesture?.kind === 'pointer' && gesture.id === e.pointerId) drag(e.clientX,e.clientY,e);
  });
  function pointerEnd(e) {
    if (gesture?.kind === 'pointer' && gesture.id === e.pointerId) finish(e.type === 'pointerup');
  }
  rail.addEventListener('pointerup', pointerEnd);
  rail.addEventListener('pointercancel', pointerEnd);
  rail.addEventListener('lostpointercapture', pointerEnd);
  rail.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || (e.shiftKey && e.deltaY)) {
      e.preventDefault(); cancelGlide();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rail.clientWidth : 1;
      move((e.deltaX || e.deltaY) * unit);
      manual();
    }
  }, {passive:false});
  function step(direction) {
    cancelGlide();
    move(direction * Math.min(rail.clientWidth * .65,cycle * .4));
    manual();
  }
  rail.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  document.querySelectorAll('[data-scroll]').forEach(button => {
    button.addEventListener('click', () => step(Number(button.dataset.scroll)));
  });
  new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    if (!inView) cancelGlide();
    schedule();
  }, {threshold:.05}).observe(rail);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelGlide(); finish(false); }
    schedule();
  });
  document.querySelector('.cinta-controls').hidden = false;
  sync();
}
