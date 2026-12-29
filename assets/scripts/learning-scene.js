(() => {
  const demo = document.querySelector('.learning-demo');
  if (!demo) return;
  const section = demo.closest('section');
  const toggle = demo.querySelector('.learning-toggle');
  const map = demo.querySelector('.learning-map');
  const steps = [...demo.querySelectorAll('.learning-step')];
  const planes = [...demo.querySelectorAll('.learning-plane')];
  const hint = demo.querySelector('.learning-hint');
  const { gsap, ScrollTrigger } = window;
  // Part du défilement épinglé : ouverture, puis un palier par composante.
  const OPENING = .24, STEPS_END = .96;
  let three = null, selected = -1, isOpen = null, trigger = null, glide = null;
  demo.classList.add('is-enhanced');
  toggle.hidden = false;
  const setOpen = open => {
    if (open !== isOpen) {
      isOpen = open;
      demo.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      map.inert = !open;
      map.setAttribute('aria-hidden', String(!open));
    }
    hint.textContent = open ? 'Réduire la vue' : three ? 'Explorer la vue 3D' : 'Explorer les 5 composantes';
    if (!trigger) three?.setOpen(open);
  };
  const select = index => {
    if (index === selected) return;
    selected = index;
    steps.forEach((step, i) => step.setAttribute('aria-pressed', String(i === index)));
    planes.forEach((plane, i) => plane.classList.toggle('is-selected', i === index));
    three?.select(index);
  };
  const follow = progress => {
    three?.setProgress(Math.min(1, progress / OPENING));
    // Un focus dans la liste la garde accessible, même au tout début du défilement.
    setOpen(progress > OPENING * .45 || map.contains(document.activeElement));
    const local = (progress - OPENING) / (STEPS_END - OPENING);
    select(Math.max(0, Math.min(steps.length - 1, Math.floor(local * steps.length))));
  };
  /** Rejoint un point de la séquence en gardant le défilement doux de la page synchronisé. */
  const travel = progress => {
    glide?.kill();
    const position = { y: scrollY };
    const jump = window.motionKit?.wheel?.jump ?? (top => scrollTo({ top, behavior: 'instant' }));
    glide = gsap.to(position, { y: trigger.start + (trigger.end - trigger.start) * progress, duration: 1.1, ease: 'power3.inOut', onUpdate: () => jump(position.y) });
  };
  for (const type of ['wheel', 'touchstart', 'pointerdown']) addEventListener(type, () => glide?.kill(), { passive: true });
  toggle.addEventListener('click', () => trigger ? travel(isOpen ? 0 : OPENING + .06) : setOpen(!isOpen));
  steps.forEach((step, index) => {
    step.disabled = false;
    step.addEventListener('click', () => trigger ? travel(OPENING + (STEPS_END - OPENING) * (index + .5) / steps.length) : select(index));
  });
  demo.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !isOpen) return;
    toggle.focus({ preventScroll: true });
    if (trigger) travel(0); else setOpen(false);
  });
  setOpen(false);
  select(0);

  const canRender = 'IntersectionObserver' in window && 'WebGL2RenderingContext' in window && location.protocol !== 'file:';
  let media = null;
  if (canRender && gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    media = gsap.matchMedia();
    // Grand écran : la section reste en place (position: sticky) pendant que la vue s'ouvre.
    media.add('(min-width: 1100px) and (min-height: 660px) and (prefers-reduced-motion: no-preference)', () => {
      section.classList.add('is-scrolly');
      trigger = ScrollTrigger.create({
        trigger: section, start: 'top top', end: 'bottom bottom',
        onUpdate: self => follow(self.progress), onRefresh: self => follow(self.progress)
      });
      follow(trigger.progress);
      return () => {
        trigger.kill(); trigger = null; glide?.kill();
        section.classList.remove('is-scrolly');
        setOpen(false);
      };
    });
  }
  // A local module is loaded near the viewport; the CSS view stays usable if it fails.
  if (canRender) {
    const lost = () => { three = null; media?.revert(); setOpen(Boolean(isOpen)); };
    const loader = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      loader.disconnect();
      import('./learning-three.mjs?v=atelier-1').then(module => module.createLearningScene({ demo, toggle, steps, onFallback: lost })).then(scene => {
        if (!scene) return;
        three = scene;
        three.select(selected);
        if (trigger) follow(trigger.progress); else setOpen(isOpen);
      }).catch(error => {
        console.warn('Vue 3D indisponible, version CSS conservée.', error);
        demo.classList.remove('has-webgl');
        demo.querySelector('.learning-webgl')?.remove();
        lost();
      });
    }, { rootMargin: '600px' });
    loader.observe(demo);
  }
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      demo.classList.add('is-arriving');
      observer.disconnect();
    }, { threshold: .2 });
    observer.observe(demo);
  }
})();
