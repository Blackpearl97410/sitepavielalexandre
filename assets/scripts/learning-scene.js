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
  let three = null, selected = -1, base = 0, faced = -1, isOpen = null, trigger = null, glide = null;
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
    if (!open) face(-1);
    if (!trigger) three?.setOpen(open);
  };
  const show = index => {
    if (index === selected) return;
    selected = index;
    steps.forEach((step, i) => step.setAttribute('aria-pressed', String(i === index)));
    planes.forEach((plane, i) => plane.classList.toggle('is-selected', i === index));
  };
  /**
   * Tourne une carte face au visiteur, ou la repose avec -1.
   * Depuis la liste, le texte déplié ne change pas : les lignes ne bougent pas sous le curseur.
   */
  const face = (index, fromList = false) => {
    faced = three ? index : -1;
    show(faced < 0 || fromList ? base : faced);
    three?.select(faced < 0 ? base : faced);
    three?.face(faced);
  };
  const select = index => { base = index; face(faced, true); };
  const follow = progress => {
    three?.setProgress(Math.min(1, progress / OPENING));
    // Un focus dans la liste la garde accessible, même au tout début du défilement.
    setOpen(progress > OPENING * .45 || map.contains(document.activeElement));
    const local = (progress - OPENING) / (STEPS_END - OPENING);
    const index = Math.max(0, Math.min(steps.length - 1, Math.floor(local * steps.length)));
    if (index === base) return;
    // Le défilement reprend la main sur le survol, sauf pendant un trajet lancé par un clic.
    if (!glide?.isActive()) faced = -1;
    base = index; face(faced);
  };
  /** Rejoint un point de la séquence en gardant le défilement doux de la page synchronisé. */
  const travel = progress => {
    glide?.kill();
    const position = { y: scrollY };
    const jump = window.motionKit?.wheel?.jump ?? (top => scrollTo({ top, behavior: 'instant' }));
    glide = gsap.to(position, { y: trigger.start + (trigger.end - trigger.start) * progress, duration: 1.1, ease: 'power3.inOut', onUpdate: () => jump(position.y) });
  };
  for (const type of ['wheel', 'touchstart', 'pointerdown']) addEventListener(type, () => glide?.kill(), { passive: true });
  const isTouch = event => event.pointerType ? event.pointerType === 'touch' : matchMedia('(hover: none)').matches;
  const cardAt = event => event.target.closest('.learning-toggle') && !event.target.closest('.learning-hint') ? three?.pick(event.clientX, event.clientY) ?? -1 : -1;
  /** Clic ou toucher sur une étape, dans la liste ou sur sa carte. Au doigt, un second toucher repose la carte. */
  const choose = (index, event) => {
    if (isTouch(event)) face(faced === index ? -1 : index);
    if (trigger) travel(OPENING + (STEPS_END - OPENING) * (index + .5) / steps.length); else select(index);
  };
  toggle.addEventListener('click', event => {
    const card = isOpen && event.detail ? cardAt(event) : -1;
    if (card >= 0) choose(card, event);
    else if (trigger) travel(isOpen ? 0 : OPENING + .06);
    else setOpen(!isOpen);
  });
  steps.forEach((step, index) => {
    step.disabled = false;
    step.addEventListener('click', event => choose(index, event));
    step.addEventListener('focus', () => { if (step.matches(':focus-visible')) face(index, true); });
    step.addEventListener('blur', () => { if (faced === index) face(-1); });
  });
  const mouse = { x: -1, y: -1 };
  demo.addEventListener('pointermove', event => {
    // Quand la liste se réorganise, le navigateur renvoie un mouvement sans que la souris ait bougé.
    if (event.pointerType === 'touch' || !isOpen || (event.clientX === mouse.x && event.clientY === mouse.y)) return;
    mouse.x = event.clientX; mouse.y = event.clientY;
    const row = event.target.closest('.learning-map > li'), index = row ? [...map.children].indexOf(row) : cardAt(event);
    if (index !== faced) face(index, Boolean(row));
  }, { passive: true });
  demo.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') face(-1); });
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
      import('./learning-three.mjs?v=face-20261230').then(module => module.createLearningScene({ demo, toggle, steps, onFallback: lost })).then(scene => {
        if (!scene) return;
        three = scene;
        three.select(base);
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
