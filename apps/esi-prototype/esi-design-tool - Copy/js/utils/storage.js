/* storage.js — namespaced localStorage with JSON safety */

(function (root) {
  const HAS_STORAGE = (() => {
    try {
      const k = '__esi_check__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch { return false; }
  })();

  function nsKey(ns, key) {
    return `esi:${ns}:${key}`;
  }

  function safeParse(v, fallback) {
    if (v === null || v === undefined) return fallback;
    try { return JSON.parse(v); } catch { return fallback; }
  }

  const StorageNS = (namespace = 'app') => {
    if (!HAS_STORAGE) {
      // In-memory fallback
      const mem = new Map();
      return {
        get: (key, fallback = null) => mem.has(key) ? mem.get(key) : fallback,
        set: (key, value) => { mem.set(key, value); return true; },
        remove: (key) => mem.delete(key),
        keys: () => Array.from(mem.keys()),
        clear: () => mem.clear(),
        // Helpers for arrays
        getArray: (key) => Array.isArray(mem.get(key)) ? mem.get(key) : [],
        pushToArray: (key, item, limit) => {
          const arr = Array.isArray(mem.get(key)) ? mem.get(key) : [];
          arr.push(item);
          if (limit && arr.length > limit) arr.splice(0, arr.length - limit);
          mem.set(key, arr);
          return arr;
        }
      };
    }

    return {
      get: (key, fallback = null) => {
        const raw = localStorage.getItem(nsKey(namespace, key));
        return safeParse(raw, fallback);
      },
      set: (key, value) => {
        localStorage.setItem(nsKey(namespace, key), JSON.stringify(value));
        return true;
      },
      remove: (key) => localStorage.removeItem(nsKey(namespace, key)),
      keys: () => Object.keys(localStorage).filter(k => k.startsWith(`esi:${namespace}:`))
                                         .map(k => k.replace(`esi:${namespace}:`, '')),
      clear: () => {
        Object.keys(localStorage).forEach(k => {
          if (k.startsWith(`esi:${namespace}:`)) localStorage.removeItem(k);
        });
      },
      // Array helpers
      getArray: (key) => {
        const v = safeParse(localStorage.getItem(nsKey(namespace, key)), []);
        return Array.isArray(v) ? v : [];
      },
      pushToArray: (key, item, limit) => {
        const arr = (() => {
          const v = safeParse(localStorage.getItem(nsKey(namespace, key)), []);
          return Array.isArray(v) ? v : [];
        })();
        arr.push(item);
        if (limit && arr.length > limit) arr.splice(0, arr.length - limit);
        localStorage.setItem(nsKey(namespace, key), JSON.stringify(arr));
        return arr;
      }
    };
  };

  root.esiStorage = { ns: StorageNS };
})(window);
