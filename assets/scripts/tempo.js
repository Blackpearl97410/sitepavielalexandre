import { chapters, paths, replies } from './tempo-scenario.mjs?v=hermes-calme';
import { followPage } from './hermes-position.mjs?v=audit-20261230';

(() => {
  'use strict';

  const scenes = chapters.map(chapter => ({
    ...chapter, section: document.getElementById(chapter.id)
  })).filter(scene => scene.section);

  const assistant = document.querySelector('.tempo-assistant');
  const panel = document.getElementById('tempo-panel');
  const dock = assistant.querySelector('.tempo-dock');
  const launcher = assistant.querySelector('.tempo-launcher');
  const toggle = assistant.querySelector('.tempo-dock__toggle');
  const launcherWords = document.getElementById('tempo-launcher-words');
  const close = panel.querySelector('.tempo-panel__close');
  const form = panel.querySelector('form');
  const input = form.querySelector('input');
  const openers = [...document.querySelectorAll('[data-tempo-open]')];
  const log = panel.querySelector('[role="log"]');
  const choices = panel.querySelector('.tempo-panel__choices');
  const title = panel.querySelector('[data-tempo-chapter]');
  const context = panel.querySelector('[data-tempo-context]');
  const pathLabel = panel.querySelector('[data-tempo-path]');
  const peek = launcher.querySelector('[data-tempo-peek]');
  const navigation = document.getElementById('navigation');
  const positionGuide = followPage(assistant, dock, navigation);
  let activeScene;
  let activePath;
  let opener = launcher;
  let scrollFrame = 0;
  let nextScene;
  let sceneTimer;
  // Passé l'accueil, Hermès se replie pour ne masquer ni titre ni champ.
  // Écran moyen ou bas : il reste replié dès l'accueil, où il toucherait le titre.
  // Dès que le visiteur touche au bouton, c'est son choix qui compte.
  const crowded = matchMedia('(min-width: 761px) and (max-width: 1099px), (min-width: 761px) and (max-height: 700px)');
  let chosen = false;
  const typeset = text => text.replace(/ (?=[?!:;»])/g, '\u00a0');

  function appendMessage(message, speaker, link) {
    const bubble = document.createElement('p');
    bubble.className = speaker === 'Vous' ? 'tempo-message tempo-message--user' : 'tempo-message';
    const label = document.createElement('span');
    label.className = 'visually-hidden';
    label.textContent = speaker + '. ';
    bubble.append(label, message);

    if (link) {
      const anchor = document.createElement('a');
      anchor.href = link[0];
      anchor.textContent = link[1] + ' →';
      bubble.append(document.createElement('br'), anchor);
    }

    log.append(bubble);
    if (log.childElementCount > 31) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function answer(question, topic) {
    const text = question.trim();
    if (!text) return;
    const normalized = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const key = topic ?? Object.keys(replies).find(key => replies[key].keywords.test(normalized));
    const reply = replies[key];
    appendMessage(text, 'Vous');
    if (reply) {
      if (Object.hasOwn(paths, key) && activePath !== paths[key]) {
        activePath = paths[key];
        renderStory();
      }
      appendMessage(reply.text, 'Hermès', reply.link);
      return;
    }
    appendMessage('Prenez la dernière fois où ça vous a ralenti. Qu’essayiez-vous de finir et à quel moment avez-vous bloqué ? Avec ces deux repères, on peut choisir un premier essai.', 'Hermès', replies.contact.link);
  }

  function setPanel(open, restoreFocus = true) {
    panel.hidden = !open;
    dock.hidden = open;
    positionGuide();
    openers.forEach(button => button.setAttribute('aria-expanded', String(open)));
    if (open) close.focus({ preventScroll: true });
    else if (restoreFocus) {
      const bounds = opener.getBoundingClientRect();
      const onScreen = bounds.top >= navigation.offsetHeight && bounds.bottom <= window.innerHeight;
      (onScreen ? opener : launcher).focus({ preventScroll: true });
    }
  }

  function renderStory() {
    const personalized = activePath?.notes[activeScene.id];
    peek.textContent = typeset(personalized ?? activeScene.line);
    title.textContent = activeScene.title;
    context.textContent = typeset(personalized ?? activeScene.detail);
    pathLabel.hidden = !activePath;
    pathLabel.textContent = activePath ? 'Votre piste · ' + activePath.label : '';
  }

  function updateScene() {
    scrollFrame = 0;
    const heroBottom = scenes[0].section.getBoundingClientRect().bottom;
    const overHero = heroBottom > navigation.offsetHeight;
    document.body.classList.toggle('tempo-over-hero', overHero);
    if (!chosen && !dock.hidden && !dock.contains(document.activeElement)) setCompact(crowded.matches || heroBottom < window.innerHeight * .7);
    const readingLine = window.innerHeight * 0.43;
    let current = scenes[0];
    for (const scene of scenes) {
      if (scene.section.getBoundingClientRect().top > readingLine) break;
      current = scene;
    }
    if (!activeScene) {
      showChapter(current);
      return;
    }
    if (current !== nextScene) {
      nextScene = current;
      clearTimeout(sceneTimer);
      if (current !== activeScene) sceneTimer = setTimeout(() => showChapter(current), 220);
    }
    positionGuide();
  }

  function showChapter(current) {
    activeScene = current;
    nextScene = current;
    renderStory();
    const focusedTopic = choices.contains(document.activeElement);
    choices.replaceChildren(...current.topics.map(topic => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = replies[topic].question;
      button.addEventListener('click', () => answer(replies[topic].question, topic));
      return button;
    }));
    if (focusedTopic) choices.firstElementChild.focus({ preventScroll: true });
    positionGuide();
  }

  function scheduleUpdate() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScene);
  }

  openers.forEach(button => button.addEventListener('click', () => {
    if (!panel.hidden) {
      setPanel(false);
      return;
    }
    opener = button;
    setPanel(true);
  }));
  close.addEventListener('click', () => setPanel(false));
  function setCompact(compact) {
    if (launcherWords.hidden === compact) return;
    const label = compact ? 'Afficher les messages d’Hermès' : 'Réduire les messages d’Hermès';
    launcherWords.hidden = compact;
    dock.classList.toggle('is-compact', compact);
    toggle.setAttribute('aria-expanded', String(!compact));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.firstElementChild.textContent = compact ? '+' : '−';
    positionGuide();
  }
  toggle.addEventListener('click', () => { chosen = true; setCompact(!launcherWords.hidden); });
  dock.addEventListener('pointerleave', scheduleUpdate);
  dock.addEventListener('focusout', scheduleUpdate);
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    setPanel(false);
  });
  log.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const destination = document.getElementById(link.hash.slice(1));
    if (destination && !destination.hasAttribute('tabindex')) destination.tabIndex = -1;
    setPanel(false, false);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    answer(input.value);
    input.value = '';
    input.focus();
  });

  addEventListener('scroll', scheduleUpdate, { passive: true });
  addEventListener('resize', scheduleUpdate);
  addEventListener('load', scheduleUpdate, { once: true });
  const consent = document.querySelector('.consent-banner');
  if (consent) new ResizeObserver(scheduleUpdate).observe(consent);
  new ResizeObserver(scheduleUpdate).observe(dock);
  document.querySelector('main').addEventListener('click', scheduleUpdate);
  document.querySelector('main').addEventListener('transitionend', scheduleUpdate);
  assistant.hidden = false;
  openers.forEach(button => { button.hidden = false; });
  updateScene();
})();
