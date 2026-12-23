// One draw per launch. Text keys survive changes to the order of the catalog.
(() => {
  'use strict';
  function next(state, keys, random = Math.random) {
    const pool = new Set(keys);
    if (!pool.size) throw new Error('Empty quote pool');
    const history = state?.version === 3 && Array.isArray(state.seen) ? state.seen : [];
    const seen = new Set(history.filter(key => pool.has(key)));
    const last = history.at(-1) ?? state?.selected ?? keys[state?.index];
    if (seen.size === pool.size) seen.clear();
    // A fresh round includes every quote, without a repeat across the boundary.
    const choices = [...pool].filter(key => !seen.has(key) &&
      (seen.size > 0 || pool.size === 1 || key !== last));
    seen.add(choices[Math.floor(random() * choices.length)]);
    return {version: 3, seen: [...seen]};
  }
  globalThis.ProcatsDailyQuote = {next};
})();
