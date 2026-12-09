import { useEffect } from 'react';

const REVEAL_SELECTOR = [
  'section:not(.clinic-hero):not(.about-hero):not(.contact-redesign-hero)',
  '.page-content .card',
  '.page-content article',
  '.page-content .appointment-history-item',
  '.booking-page > header',
  '.booking-step-card',
  '.auth-card',
  '.auth-main-panel',
  '.module-feature-card',
  '.pharmacy-product-card',
  '.clinic-quick-strip',
  '.clinic-home-footer',
  '.home-footer',
  '.clinic-steps-grid > article',
  '.clinic-preview-stats > article',
  '.clinic-preview-appointment',
  '.clinic-preview-openings',
  '.clinic-preview-focus',
  '.clinic-preview-note',
  '.clinic-support-cards > *',
  '.about-role-card',
  '.about-principles-card',
  '.contact-info-group',
  '.contact-info-item',
  '.contact-message-card',
  '.contact-message-form > label',
  '.contact-message-form > button',
  '.contact-map-frame',
  '.contact-map-link',
  '.health-topic-card',
  '.home-medicine-card',
  '.doctors-card-grid > *',
].join(',');

const WORD_SELECTOR = [
  'main h1',
  'main h2',
  'main h3',
  '.page-content h1',
  '.page-content h2',
  '.page-content h3',
  '.auth-layout h1',
  '.auth-layout h2',
  '.clinic-homepage h1',
  '.clinic-homepage .clinic-section-heading h2',
  '.clinic-homepage .clinic-steps-grid h3',
  '.clinic-homepage .clinic-support-copy h2',
  '.clinic-homepage .clinic-pharmacy-callout h2',
  '.about-page h1',
  '.about-page .about-section-heading h2',
  '.about-page .about-role-card h3',
  '.about-page .about-principles-card h2',
  '.contact-page h1',
  '.contact-page .contact-redesign-section-heading h2',
  '.contact-page .contact-info-clinic-title h3',
  '.contact-page .contact-message-heading h2',
].join(',');

function revealWords(heading) {
  if (heading.classList.contains('scroll-words-ready')) return;

  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) {
    if (walker.currentNode.textContent.trim()) textNodes.push(walker.currentNode);
  }

  let wordIndex = 0;
  textNodes.forEach((textNode) => {
    const fragment = document.createDocumentFragment();
    textNode.textContent.split(/(\s+)/).forEach((part) => {
      if (!part.trim()) {
        fragment.append(document.createTextNode(part));
        return;
      }

      const word = document.createElement('span');
      word.className = 'scroll-motion-word';
      word.style.setProperty('--word-delay', `${wordIndex * 38}ms`);
      word.textContent = part;
      fragment.append(word);
      wordIndex += 1;
    });
    textNode.replaceWith(fragment);
  });

  heading.classList.add('scroll-words-ready');
}

export default function useScrollMotion(rootRef, { enabled = true, animateWords = true } = {}) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (!enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      root.classList.remove('has-scroll-motion');
      return undefined;
    }

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('is-visible');
        else entry.target.classList.remove('is-visible');
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    const prepareNode = (node) => {
      if (!(node instanceof Element)) return;
      const revealTargets = [];
      if (node.matches(REVEAL_SELECTOR)) revealTargets.push(node);
      revealTargets.push(...node.querySelectorAll(REVEAL_SELECTOR));
      revealTargets.forEach((target) => {
        if (!target.classList.contains('scroll-reveal')) {
          const siblingIndex = Array.from(target.parentElement?.children || []).indexOf(target);
          target.style.setProperty('--scroll-delay', `${Math.min(Math.max(siblingIndex, 0), 5) * 65}ms`);
          target.classList.add('scroll-reveal');
        }
        if (!target.classList.contains('is-visible')) revealObserver.observe(target);
      });

      if (animateWords) {
        const headings = [];
        if (node.matches(WORD_SELECTOR)) headings.push(node);
        headings.push(...node.querySelectorAll(WORD_SELECTOR));
        headings.forEach((heading) => {
          revealWords(heading);
          heading.classList.add('scroll-reveal', 'scroll-word-reveal');
          if (!heading.classList.contains('is-visible')) revealObserver.observe(heading);
        });
      }
    };

    root.classList.add('has-scroll-motion');
    prepareNode(root);

    const mutationObserver = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach(prepareNode));
    });
    mutationObserver.observe(root, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      revealObserver.disconnect();
      root.classList.remove('has-scroll-motion');
    };
  }, [rootRef, enabled, animateWords]);
}
