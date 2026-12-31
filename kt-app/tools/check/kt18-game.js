// For `--script` of kt-app/tools/check/update.mjs, store.mjs dump or targets.mjs: unticks the three extra rules of Kill Team 2018,
// makes a filled roster, starts a game with it and begins the battle. Works from one address only, app/index.html#kt18/rules.
// Everything stays in the throwaway browser.
(async () => {
  if (location.hash !== '#kt18/rules') throw new Error(`kt18-game.js works from app/index.html#kt18/rules only, not from ${location.hash || 'an address without #'}`);
  const until = async (what, find) => {
    for (const start = performance.now(); performance.now() - start < 20000;) {
      const found = find();
      if (found) return found;
      await new Promise((done) => { setTimeout(done, 50); });
    }
    throw new Error(`kt18-game.js waited 20 seconds for: ${what}`);
  };
  const named = (words, root = document) => [...root.querySelectorAll('button, a.btn')].find((e) => words.test(e.textContent.trim()) && !e.disabled && e.checkVisibility());
  const press = async (what, words, root) => (await until(what, () => named(words, root?.() ?? document))).click();
  const box = () => document.querySelector('dialog[open], [role=dialog][data-open]') ?? document.createElement('i');

  const extras = await until('the extra rules', () => document.querySelector('details.rules-extras'));
  extras.open = true;
  const ticks = [...extras.querySelectorAll('input[type=checkbox]')];
  if (ticks.length !== 3 || !ticks.every((t) => t.checked)) throw new Error(`kt18-game.js: expected three ticked boxes, found ${ticks.map((t) => t.checked)}`);
  for (const t of ticks) t.click();
  await until('the boxes to be empty', () => [...document.querySelectorAll('details.rules-extras input[type=checkbox]')].every((t) => !t.checked));

  location.hash = '#kt18/rosters';
  await press('the "new roster" button', /^new roster$/i);
  // The list is ours, and draws its entries at the end of the page once it is open. Until WP-83 b3 it was the browser's own, which hears
  // of a value only when it is set past its own setter and followed by a change event
  const list = await until('the list of kill teams', () => [...box().querySelectorAll('select')].find((s) => [...s.options].some((o) => /^Kroot/.test(o.text)))
    ?? [...box().querySelectorAll('[role=combobox]')].find((e) => /^Kill Team/.test(document.getElementById(e.getAttribute('aria-labelledby'))?.textContent ?? '')));
  if (list.localName === 'select') {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(list, [...list.options].find((o) => /^Kroot/.test(o.text)).value);
    list.dispatchEvent(new Event('change', { bubbles: true }));
  } else {
    list.click();
    (await until('Kroot in the open list', () => [...document.querySelectorAll('[role=option]')].find((e) => e.checkVisibility() && /^Kroot/.test(e.textContent)))).click();
  }
  await until('"Fill my team", ticked', () => [...box().querySelectorAll('label')].find((l) => /Fill my team/.test(l.textContent) && (l.control ?? l.querySelector('input'))?.checked));
  await press('Create', /^Create$/, box);
  await press('Play with this roster', /^(Deploy|Play with this roster|Play)$/);
  await press('Start Game', /^Start Game$/);
  await press('Begin Battle', /^Begin Battle$/);
  (await until('the initiative buttons', () => document.querySelector('[role="group"][aria-label="Initiative"] button'))).click();
  await until('round 1 on the tracker', () => /\b1\/\d/.test(document.body.innerText));
  await until('the message to go', () => !document.querySelector('.kt-toast'));
})()
