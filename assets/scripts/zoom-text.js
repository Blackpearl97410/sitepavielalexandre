/*
 * Safari : quand la page est zoomée, une taille de texte en vw ou svh n'est pas ramenée au zoom,
 * contrairement aux largeurs. À 125 %, les titres sortent donc 1,25 fois trop grands.
 * On compare les deux et on corrige les unités utilisées pour le texte. Ailleurs, rien ne change.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const fit = () => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:50vw;font-size:50vw;line-height:1';
    root.append(probe);
    const { width, fontSize } = getComputedStyle(probe), ratio = parseFloat(width) / parseFloat(fontSize);
    probe.remove();
    const off = ratio > 0 && Math.abs(ratio - 1) > .01;
    for (const unit of ['vw', 'svh']) {
      if (off) root.style.setProperty(`--text-${unit}`, `calc(1${unit} * ${ratio.toFixed(4)})`);
      else root.style.removeProperty(`--text-${unit}`);
    }
  };
  fit();
  addEventListener('resize', fit);
})();
