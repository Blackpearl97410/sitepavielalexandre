import { renderOrbits } from '../vendor/thinking-orb/working.mjs';

const canvas = document.querySelector('.tempo-orb__canvas');
const pause = document.querySelector('.tempo-orb__pause');
const context = canvas.getContext('2d');

if (context) startOrbit();

function startOrbit() {
  let movement = null;
  // L'orbe 2D n'apparaît que si la scène 3D est impossible : jamais pendant son chargement.
  let orbit = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const options = { orbitN: 14, ghostN: 56, ghostR: .85, ghostA: .49, particles: 3, partR: 1.2, partRDepth: 1 };
  let side = 1;
  let frame = 0;
  let last = 0;
  let time = .6;
  let onScreen = false;
  let paused = false;

  function draw() {
    context.clearRect(0, 0, side, side);
    const { dots } = renderOrbits(side, time, options);
    for (const dot of dots) {
      const lightness = Math.round(78 - dot.white * 42);
      context.fillStyle = `hsl(160 79% ${lightness}% / ${dot.a ?? .94})`;
      context.beginPath();
      context.arc(dot.x, dot.y, dot.r, 0, 2 * Math.PI);
      context.fill();
    }
  }

  function tick(now) {
    const elapsed = now - last;
    if (elapsed >= 1000 / 42) {
      time += Math.min(elapsed, 100) * .00084;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    pause.hidden = reducedMotion.matches;
    if (orbit && onScreen && !document.hidden && !paused && !reducedMotion.matches) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    side = Math.max(1, canvas.clientWidth);
    const scale = Math.min(2, devicePixelRatio || 1, 1800 / side);
    canvas.width = canvas.height = Math.round(side * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    if (orbit && !document.hidden) draw();
  }

  pause.addEventListener('click', () => {
    paused = !paused;
    movement?.pause(paused);
    const label = paused ? 'Reprendre l’animation' : 'Mettre en pause l’animation';
    pause.setAttribute('aria-label', label);
    pause.title = label;
    pause.firstElementChild.textContent = paused ? '▶' : 'Ⅱ';
    sync();
  });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
  resize();
  sync();

  function setOrbit(value) {
    orbit = value; canvas.closest('.tempo-orb').classList.toggle('is-orbit', value);
    if (value) draw();
    sync();
  }

  // Le mouvement mécanique démarre dès que possible ; l'orbe 2D reste le secours.
  const upgrade = async () => {
    if (location.protocol === 'file:' || !('WebGL2RenderingContext' in window) || navigator.connection?.saveData) { setOrbit(true); return; }
    const figure = canvas.closest('.tempo-orb');
    try {
      const { createMovement } = await import('./atelier/mouvement.mjs');
      movement = await createMovement({
        figure,
        onLost() { movement = null; figure.classList.remove('has-movement'); setOrbit(true); }
      });
      if (!movement) { setOrbit(true); return; }
      movement.pause(paused);
      figure.classList.add('has-movement');
      sync();
      const { gsap, ScrollTrigger } = window;
      if (!gsap || !ScrollTrigger) return;
      gsap.registerPlugin(ScrollTrigger);
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const trigger = ScrollTrigger.create({
          trigger: '#hero', start: 'top top', end: 'bottom top',
          onUpdate: self => movement?.setScroll(self.progress), onRefresh: self => movement?.setScroll(self.progress)
        });
        return () => { trigger.kill(); movement?.setScroll(0); };
      });
    } catch (error) {
      console.warn('Scène 3D indisponible, animation 2D conservée.', error);
      movement = null;
      figure.classList.remove('has-movement');
      figure.querySelector('.tempo-orb__movement')?.remove();
      setOrbit(true);
    }
  };
  upgrade();
}
