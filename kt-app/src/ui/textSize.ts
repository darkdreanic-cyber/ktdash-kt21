// Sets the size of all letters: --text-scale on <html>, which src/index.css multiplies the browser's usual size by.
import { textScale } from '../core/textSize.ts';
import { textSize, watchTextSize } from '../store/settings.ts';

/** The device's own body text in px. Only WebKit (Safari, the Home Screen, every browser on an iPhone) knows this font by name. */
function deviceBody(): number | undefined {
  const probe = document.createElement('span');
  probe.style.setProperty('font-size', '100px'); // stays where the next line is not understood
  probe.style.setProperty('font', '-apple-system-body');
  document.body.append(probe);
  const px = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  return px > 0 && px !== 100 ? px : undefined;
}

function applyTextSize(): void {
  const choice = textSize();
  const scale = textScale(choice, choice === 'phone' ? deviceBody() : undefined);
  const html = document.documentElement;
  if (scale !== 1) return html.style.setProperty('--text-scale', String(scale));
  html.style.removeProperty('--text-scale'); // the usual size leaves no mark on the page
  if (!html.getAttribute('style')) html.removeAttribute('style');
}

/** Before the first drawing, after a choice, and when someone comes back from the phone's own settings. */
export function followTextSize(): void {
  applyTextSize();
  watchTextSize(applyTextSize);
  window.addEventListener('pageshow', applyTextSize);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') applyTextSize(); });
}
