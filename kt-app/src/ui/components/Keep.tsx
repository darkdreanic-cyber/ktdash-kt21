// Reminders that keep someone from losing the rosters saved in their browser. The KT21 pages have the same ones (../js/offline-boot.js, ../js/local-api.js).
import { useState } from 'react';
import { exportBackup, reasonOf } from '../../data/packs.ts';
import { HOSTED, KTDASH } from '../../site.ts';
import { nowIso } from '../../core/ids.ts';
import { useApp } from '../../store/appStore.ts';
import { download } from '../files.ts';
import { Icon } from './ui.tsx';

const HIDDEN = 'ktdash.home-screen-hint'; // the KT21 pages use it too
const SAVED = 'ktdash.backup.kt-app';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: asked again next time */
  }
}

/** Safari on an iPhone or iPad, not the app on its Home Screen. */
function inIosBrowser(): boolean {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return HOSTED && ios && !(navigator as { standalone?: boolean }).standalone;
}

export function HomeScreenHint() {
  const [shown, setShown] = useState(() => inIosBrowser() && !read(HIDDEN));
  if (!shown) return null;
  return (
    <div className="offline-box m-2">
      <strong>Keep your rosters:</strong> Safari can delete them after a week without a visit. Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>, and open KT Primer from there.{' '}
      <a href={`${KTDASH.about}#home-screen`}>How it works</a>{' · '}
      <button type="button" className="kt-plain text-decoration-underline" onClick={() => { write(HIDDEN, '1'); setShown(false); }}>Hide</button>
    </div>
  );
}

/** True once the file is made. Nothing is written to the device but the day of it, so a failure speaks of the file and not of saved changes. */
export async function saveBackup(): Promise<boolean> {
  try {
    download(`kt-primer-2018-2024-backup-${nowIso().slice(0, 10)}.json`, await exportBackup());
  } catch (e) {
    useApp.getState().notify(`The backup file could not be made: ${reasonOf(e)}`, true);
    return false;
  }
  write(SAVED, nowIso());
  return true;
}

export function BackupReminder() {
  const [last, setLast] = useState(() => read(SAVED));
  const days = last ? Math.floor((Date.now() - Date.parse(last)) / 86_400_000) : undefined;
  return (
    <p className="small m-0 pt-2">
      {(days === undefined || days > 30) && <Icon name="exclamation-triangle" className="text-warning" />}{' '}
      {days === undefined ? 'No backup yet.' : `Last backup: ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}.`}{' '}
      <button type="button" className="kt-plain text-decoration-underline" onClick={async () => { if (await saveBackup()) setLast(nowIso()); }}>Save a backup file</button>
    </p>
  );
}
