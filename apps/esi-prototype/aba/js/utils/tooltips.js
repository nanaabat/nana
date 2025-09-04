/* tooltips.js — minimal, robust tooltip manager for ESI */

(function (root) {
  const T = {
    el: null,
    offset: { x: 12, y: 14 },
    activeTarget: null,
    mouseMoveHandler: null,
    observer: null
  };

  function ensureEl() {
    if (T.el) return T.el;
    const box = document.createElement('div');
    box.className = 'tooltip-box'; // styled in esi.css/inline styles
    document.body.appendChild(box);
    T.el = box;
    return box;
  }

  function positionTooltip(e) {
    const box = ensureEl();
    const vpW = document.documentElement.clientWidth;
    const vpH = document.documentElement.clientHeight;

    let x = e.clientX + T.offset.x;
    let y = e.clientY + T.offset.y;

    // Prevent overflow
    const rect = box.getBoundingClientRect();
    if (x + rect.width > vpW - 8) x = vpW - rect.width - 8;
    if (y + rect.height > vpH - 8) y = vpH - rect.height - 8;

    box.style.left = `${x}px`;
    box.style.top = `${y}px`;
  }

  function showTooltip(target, e) {
    const text = target.getAttribute('data-tooltip');
    if (!text) return;

    const box = ensureEl();
    box.textContent = text;
    box.classList.add('active');

    T.activeTarget = target;
    if (!T.mouseMoveHandler) {
      T.mouseMoveHandler = (evt) => positionTooltip(evt);
    }
    positionTooltip(e);
    document.addEventListener('mousemove', T.mouseMoveHandler, { passive: true });
  }

  function hideTooltip() {
    const box = ensureEl();
    box.classList.remove('active');
    box.style.left = box.style.top = '';
    if (T.mouseMoveHandler) {
      document.removeEventListener('mousemove', T.mouseMoveHandler);
      T.mouseMoveHandler = null;
    }
    T.activeTarget = null;
  }

  function bind(el) {
    el.addEventListener('mouseenter', (e) => showTooltip(el, e));
    el.addEventListener('mouseleave', hideTooltip);
    el.addEventListener('focus', (e) => showTooltip(el, e), true);
    el.addEventListener('blur', hideTooltip, true);
    // Optional: touch support
    el.addEventListener('touchstart', (e) => showTooltip(el, e.touches[0] || e), { passive: true });
    el.addEventListener('touchend', hideTooltip, { passive: true });
  }

  function initTooltips(rootEl = document) {
    // Bind existing
    rootEl.querySelectorAll('[data-tooltip]').forEach(bind);

    // Observe future nodes
    if (!T.observer) {
      T.observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          m.addedNodes.forEach((node) => {
            if (!(node instanceof Element)) return;
            if (node.matches && node.matches('[data-tooltip]')) bind(node);
            node.querySelectorAll && node.querySelectorAll('[data-tooltip]').forEach(bind);
          });
        }
      });
      T.observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  }

  // Auto-init when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initTooltips());
  } else {
    initTooltips();
  }

  root.esiTooltips = { init: initTooltips, show: showTooltip, hide: hideTooltip };
})(window);
