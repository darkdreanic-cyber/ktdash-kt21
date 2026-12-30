// For `--script` of kt-app/tools/check/taps.mjs: from the empty list of rosters to the open box "Operatives" ("Models" in Kill Team 2018) of a new, empty roster.
// Works from two addresses only, with a context of its own: app/index.html#kt24/rosters (Kasrkin) and app/index.html#kt18/rosters
// (Astra Militarum; not Orks: at 375 px the line under the title of their box has two lines from the start, so a list that moves
// when that line wraps does not show). "Fill my team" is unticked. Everything stays in the throwaway browser.
// The list of kill teams is a [role=combobox] whose name begins with "Kill Team" (seen on both addresses on 30 December 2026). The <select> it was
// until WP-83 part b3 is written here too, for a build from before that.
(async () => {
  const until = async (what, find) => {
    for (const start = performance.now(); performance.now() - start < 20000;) {
      const found = find();
      if (found) return found;
      await new Promise((done) => { setTimeout(done, 50); });
    }
    throw new Error(`operatives-box.js waited 20 seconds for: ${what}`);
  };
  const edition = /^#(kt18|kt24)\/rosters$/.exec(location.hash)?.[1];
  if (!edition) throw new Error('operatives-box.js works from app/index.html#kt24/rosters and app/index.html#kt18/rosters only');
  const team = edition === 'kt24' ? 'Kasrkin' : 'Astra Militarum';
  const named = (words, root = document) => [...root.querySelectorAll('button, a.btn')].find((e) => words.test(e.textContent.trim()) && !e.disabled && e.checkVisibility());
  const press = async (what, words, root) => (await until(what, () => named(words, root?.() ?? document))).click();
  const box = () => document.querySelector('dialog[open], [role=dialog][data-open]') ?? document.createElement('i');
  const nameOf = (e) => (e.getAttribute('aria-label')
    || (e.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ')
    || [...(e.labels ?? [])].map((l) => l.textContent).join(' ')).trim();

  await press('the "new roster" button', /^new roster$/i);
  const list = await until(`the list of kill teams, with ${team}`, () => [...box().querySelectorAll('select')].find((s) => [...s.options].some((o) => o.text.startsWith(team)))
    ?? [...box().querySelectorAll('[role=combobox]')].find((c) => /^Kill Team/i.test(nameOf(c))));
  if (list.matches('select')) {
    // React hears of a value only when it is set past its own setter and followed by a change event
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(list, [...list.options].find((o) => o.text.startsWith(team)).value);
    list.dispatchEvent(new Event('change', { bubbles: true }));
  } else {
    for (const [type, Kind] of [['pointerdown', PointerEvent], ['mousedown', MouseEvent], ['pointerup', PointerEvent], ['mouseup', MouseEvent]]) list.dispatchEvent(new Kind(type, { bubbles: true, button: 0 }));
    list.click();
    (await until(`${team} among the options`, () => [...document.querySelectorAll('[role=option]')].find((o) => o.textContent.trim().startsWith(team)))).click();
  }
  const tick = () => { const label = [...box().querySelectorAll('label')].find((l) => /Fill my team/.test(l.textContent)); return label && (label.control ?? label.querySelector('input, [role=checkbox]')); };
  const ticked = (e) => e.checked ?? e.getAttribute('aria-checked') === 'true';
  if (ticked(await until('"Fill my team"', tick))) tick().click();
  await until('"Fill my team" unticked', () => { const e = tick(); return e && !ticked(e); });
  await press('Create', /^Create$/, box);
  await press('Add Operatives', /^Add (Operatives|Models)$/);
  await until('the rows of the box Operatives', () => box().querySelector('.kt-stepper'));
  // The message at the foot of the window lies over controls for 3.5 seconds
  await until('the message to go', () => !document.querySelector('.kt-toast'));
})()
