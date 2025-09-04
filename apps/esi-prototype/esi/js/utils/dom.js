/* dom.js — lightweight helpers for ESI */

(function (root) {
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const on = (el, type, handler, opts) => {
    el.addEventListener(type, handler, opts || false);
    return () => el.removeEventListener(type, handler, opts || false);
  };

  const delegate = (parent, selector, type, handler, opts) => {
    const wrapped = (e) => {
      const target = e.target.closest(selector);
      if (target && parent.contains(target)) handler.call(target, e);
    };
    parent.addEventListener(type, wrapped, opts || false);
    return () => parent.removeEventListener(type, wrapped, opts || false);
  };

  const addClass = (el, ...cls) => el.classList.add(...cls);
  const removeClass = (el, ...cls) => el.classList.remove(...cls);
  const toggleClass = (el, c, force) => el.classList.toggle(c, force);

  const setAttrs = (el, attrs = {}) => {
    Object.entries(attrs).forEach(([k, v]) => {
      if (v === null || v === undefined) return;
      if (k === 'style' && typeof v === 'object') {
        Object.assign(el.style, v);
      } else if (k in el) {
        try { el[k] = v; } catch { el.setAttribute(k, v); }
      } else {
        el.setAttribute(k, v);
      }
    });
    return el;
  };

  const create = (tag, attrs, children) => {
    const el = document.createElement(tag);
    setAttrs(el, attrs);
    if (children !== undefined && children !== null) {
      (Array.isArray(children) ? children : [children]).forEach((c) => {
        el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return el;
  };

  const show = (el) => { el.style.display = ''; el.hidden = false; return el; };
  const hide = (el) => { el.style.display = 'none'; el.hidden = true; return el; };
  const isVisible = (el) => !!(el.offsetParent || el.getClientRects().length);

  // Simple throttle for scroll/resize
  const throttle = (fn, wait = 100) => {
    let last = 0, timer = null;
    return function (...args) {
      const now = Date.now();
      const remaining = wait - (now - last);
      if (remaining <= 0) {
        last = now;
        fn.apply(this, args);
      } else if (!timer) {
        timer = setTimeout(() => {
          last = Date.now();
          timer = null;
          fn.apply(this, args);
        }, remaining);
      }
    };
  };

  // Simple debounce for input
  const debounce = (fn, wait = 200) => {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  };

  root.esiDOM = { $, $$, on, delegate, addClass, removeClass, toggleClass, setAttrs, create, show, hide, isVisible, throttle, debounce };
})(window);
