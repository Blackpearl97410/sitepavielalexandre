/* Relief des blocs HTML : inclinaison au pointeur, lumière qui suit le geste, entrées en profondeur. */
(() => {
  'use strict';
  const { gsap, ScrollTrigger } = window;
  const canRender = 'WebGL2RenderingContext' in window && 'IntersectionObserver' in window && location.protocol !== 'file:';

  /* Le nom de la signature est modelé à l'approche du pied de page. */
  const signature = document.querySelector('.signature');
  const nameScene = signature?.querySelector('.signature__scene');
  if (nameScene && canRender && !navigator.connection?.saveData) {
    const lines = [...nameScene.querySelectorAll('#signature-name > span')];
    const loader = new IntersectionObserver(async entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      loader.disconnect();
      let letters = null;
      try {
        await document.fonts.ready;
        const { createLetters } = await import('./atelier/lettres.mjs');
        letters = await createLetters({ scene: nameScene, lines, onLost() { letters = null; signature.classList.remove('has-letters'); } });
      } catch (error) {
        console.warn('Lettres 3D indisponibles, titre HTML conservé.', error);
        nameScene.querySelector('.signature__letters')?.remove();
      }
      if (!letters) return;
      signature.classList.add('has-letters');
      const start = new IntersectionObserver(seen => {
        if (!seen.some(entry => entry.isIntersecting)) return;
        start.disconnect(); letters?.reveal();
      }, { threshold: .25 });
      start.observe(nameScene);
      if (ScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
        ScrollTrigger.create({ trigger: nameScene, start: 'top bottom', end: 'bottom top', onUpdate: self => letters?.setScroll(self.progress) });
      }
    }, { rootMargin: '900px' });
    loader.observe(nameScene);
  }

  /* Les emblèmes de la boîte à outils s'animent quand le bandeau approche. */
  const tools = document.getElementById('outils');
  if (tools && canRender && !navigator.connection?.saveData) {
    const loader = new IntersectionObserver(async entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      loader.disconnect();
      try { (await import('./atelier/outils.mjs')).createTools(tools); }
      catch (error) { console.warn('Emblèmes 3D indisponibles, images conservées.', error); }
    }, { rootMargin: '700px' });
    loader.observe(tools);
  }

  /* Cartes d'offres et téléphone modelés : réservés aux écrans à souris, le mobile garde la version CSS. */
  const approach = (element, load) => {
    const loader = new IntersectionObserver(entries => { if (!entries.some(entry => entry.isIntersecting)) return; loader.disconnect(); load().catch(error => console.warn('Relief indisponible, version CSS conservée.', error)); }, { rootMargin: '700px' });
    loader.observe(element);
  };
  const offers = document.getElementById('work'), phone = document.querySelector('.phone-demo');
  if (canRender && !navigator.connection?.saveData && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    if (offers) approach(offers, async () => (await import('./atelier/cartes.mjs')).createCards({ section: offers }));
    if (phone) approach(phone, async () => (await import('./atelier/telephone.mjs')).createPhone({ demo: phone }));
  }

  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const media = gsap.matchMedia();

  /* Entrées : chaque bloc se redresse depuis l'arrière-plan, au rythme du défilement. */
  media.add('(prefers-reduced-motion: no-preference)', () => {
    const enter = (selector, from, end = 'top 45%') => gsap.utils.toArray(selector).forEach(element => {
      gsap.fromTo(element, { transformPerspective: 1500, ...from }, {
        rotateX: 0, rotateY: 0, rotateZ: 0, z: 0, y: 0, ease: 'none',
        scrollTrigger: { trigger: element, start: 'top 98%', end, scrub: .7 }
      });
    });
    enter('.certification-demo', { rotateX: 16, z: -160, y: 70, transformOrigin: '50% 100%' }, 'top 20%');
    enter('.workshop-video', { rotateX: 14, z: -120, y: 50, transformOrigin: '50% 100%' }, 'top 55%');
    enter('.linkedin-profile', { rotateX: 12, z: -140, y: 50, transformOrigin: '50% 100%' }, 'top 55%');
    enter('.reviews__reader', { rotateX: 9, z: -130, transformOrigin: '50% 0%' }, 'top 50%');
    gsap.fromTo('.phone-demo', { '--phone-turn': '-46deg', '--phone-lean': '14deg', '--phone-rise': '90px' }, {
      '--phone-turn': '-15deg', '--phone-lean': '4deg', '--phone-rise': '0px', ease: 'none',
      scrollTrigger: { trigger: '.phone-demo', start: 'top 100%', end: 'top 25%', scrub: .9 }
    });
  });

  /* Inclinaison : uniquement avec un pointeur précis. */
  media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
    const undo = [];
    const tilt = (area, target, strength) => {
      if (!area || !target) return;
      const move = Object.fromEntries(['--tilt-x', '--tilt-y'].map(name => {
        const state = { value: 0 };
        return [name, gsap.quickTo(state, 'value', { duration: .9, ease: 'power3', onUpdate: () => target.style.setProperty(name, `${state.value.toFixed(2)}deg`) })];
      }));
      const over = event => {
        if (event.pointerType === 'touch') return;
        const box = area.getBoundingClientRect(), x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
        move['--tilt-y']((x - .5) * strength * 2); move['--tilt-x']((.5 - y) * strength * 1.5);
        target.style.setProperty('--light-x', `${(x * 100).toFixed(1)}%`); target.style.setProperty('--light-y', `${(y * 100).toFixed(1)}%`);
        target.classList.add('is-lit');
      };
      const out = () => { move['--tilt-x'](0); move['--tilt-y'](0); target.classList.remove('is-lit'); };
      area.addEventListener('pointermove', over, { passive: true }); area.addEventListener('pointerleave', out);
      undo.push(() => { area.removeEventListener('pointermove', over); area.removeEventListener('pointerleave', out); target.classList.remove('is-lit'); for (const name of ['--tilt-x', '--tilt-y']) target.style.removeProperty(name); });
    };
    const deck = document.querySelector('#work .work__window');
    tilt(deck, deck, 11);
    tilt(document.querySelector('.phone-demo'), document.querySelector('.phone-shell'), 9);
    return () => undo.forEach(callback => callback());
  });
})();
