const protectedSelector = 'h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,a,button,summary,label,input,select,textarea,img,video,iframe';
const padding = 12;
const returnDelay = 1100;

function overlaps(a, b) {
  return a.left < b.right + padding && a.right > b.left - padding &&
    a.top < b.bottom + padding && a.bottom > b.top - padding;
}

export function followPage(assistant, dock, navigation) {
  const sections = [...document.querySelectorAll('main > section, #footer')].map(section => ({
    section,
    nodes: [...section.querySelectorAll(protectedSelector)]
  }));
  const narrow = matchMedia('(max-width: 760px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const consent = document.querySelector('.consent-banner');
  let parked;
  let fade;
  let returnTimer;

  return function position(canReturn = false) {
    const viewport = document.documentElement;
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    const headerBottom = navigation.getBoundingClientRect().bottom;
    const consentBox = consent?.hidden === false ? consent.getBoundingClientRect() : null;
    const panelClearance = consentBox?.right > width - assistant.offsetWidth - 20 ? height - consentBox.top : 0;
    assistant.style.setProperty('--tempo-consent-space', Math.ceil(panelClearance) + 'px');
    clearTimeout(returnTimer);
    if (dock.hidden) return;

    const { width: w, height: h } = dock.getBoundingClientRect();
    const gap = narrow.matches ? 10 : 18;
    const x = Math.max(gap, width - gap - w);
    const bottom = height - gap;
    const lowerSeat = { left: x, top: bottom - h, right: x + w, bottom };
    // Téléphone : replié, Hermès tient dans le coin bas, loin des titres qui passent sous le menu.
    if (narrow.matches && dock.classList.contains('is-compact')) {
      const floor = consentBox ? consentBox.top - gap : bottom;
      assistant.style.setProperty('--hermes-x', Math.round(x) + 'px');
      assistant.style.setProperty('--hermes-y', Math.round(floor - h) + 'px');
      // La classe reste posée : la marge de l'accueil en dépend, la retirer ferait sauter la page.
      document.body.classList.add('hermes-on-rail');
      parked = true;
      return;
    }
    let blocked = narrow.matches || lowerSeat.top < headerBottom + gap ||
      (!!consentBox && overlaps(lowerSeat, consentBox));

    if (!blocked) {
      for (const { section, nodes } of sections) {
        const sectionBox = section.getBoundingClientRect();
        // Scroll effects can carry cards past the edge of their parent section.
        if (sectionBox.bottom < lowerSeat.top - height / 2 || sectionBox.top > height * 1.5) continue;
        for (const node of nodes) {
          const box = node.getBoundingClientRect();
          if (box.width < 4 || box.height < 4 || !overlaps(lowerSeat, box)) continue;
          if (node.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue;
          // The hero image uses object-fit: contain in a wider box. Protect the painted portrait.
          let obstacle = box;
          if (node.classList.contains('tempo-orb__portrait')) {
            const paintedWidth = Math.min(box.width, box.height * node.width / node.height);
            const left = box.left + (box.width - paintedWidth) / 2;
            obstacle = { left, right: left + paintedWidth, top: box.top, bottom: box.bottom };
          }
          if (overlaps(lowerSeat, obstacle)) {
            blocked = true;
            break;
          }
        }
        if (blocked) break;
      }
    }

    const interacting = dock.matches(':hover, :focus-within');
    const useRail = blocked || (parked === true && (!canReturn || interacting));
    if (useRail && !blocked && !interacting) {
      returnTimer = setTimeout(() => position(true), returnDelay);
    }

    assistant.style.setProperty('--hermes-x', Math.round(x) + 'px');
    assistant.style.setProperty('--hermes-y', Math.round(useRail ? headerBottom + 5 : lowerSeat.top) + 'px');
    document.body.classList.toggle('hermes-on-rail', useRail);
    if (parked !== undefined && parked !== useRail && !narrow.matches && !reducedMotion.matches) {
      fade?.cancel();
      fade = dock.animate([{ opacity: .45 }, { opacity: 1 }], { duration: 480, easing: 'ease-out' });
    }
    parked = useRail;
  };
}
