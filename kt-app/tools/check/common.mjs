// What the check tools share: the scratch folder, a look at the PC, the list of started processes, the command line.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer as createPipe } from 'node:net';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Every scratch folder is a folder in here. */
export const ROOT = 'G:/Claude Code Environment/wt/_scratch';
export const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
/** Notes for whoever watches go to stderr, so that stdout holds the one JSON line. */
export const say = (...words) => console.error(...words);
export const slashes = (path) => path.replaceAll('\\', '/');

/** The real path: links followed, true upper and lower case. For a path that does not exist yet, that of the nearest folder that does. */
export function real(path) {
  let there = resolve(path);
  let rest = '';
  while (!existsSync(there)) {
    if (dirname(there) === there) throw new Error(`${path}: drive ${there} does not exist`);
    rest = join(there.slice(dirname(there).length), rest);
    there = dirname(there);
  }
  return join(realpathSync.native(there), rest);
}

/** Whether a path lies inside a folder (the folder itself does not count), with links followed. */
export function isInside(path, folder) {
  const base = slashes(real(folder)).toLowerCase().replace(/\/$/, '');
  return slashes(real(path)).toLowerCase().startsWith(`${base}/`);
}

/** Whether a text is a name, or names with "/" between them: no full path, no backslash, no "..", not empty. */
export const isName = (text) => /^\w[\w.-]*(\/\w[\w.-]*)*$/.test(text) && !/\.(\/|$)/.test(text);

/** An error when `--out` is not such a name. */
export function checkOut(out) {
  if (!isName(out)) throw new Error(`"${out}" is not a name for --out: write one such as "pages" or "wp63/pages" (letters, digits, "-", "_" and "."), not a path. It is made in out/ of the scratch folder.`);
}

/** The scratch folder for a label (`wp43`, `rc18/review-WP-43`) or a full path. Refuses every other place. Makes nothing. */
export function scratchPath(where = process.env.KTDASH_CHECK) {
  if (!where) throw new Error('No scratch folder is set. Run `node env.mjs <label>` and set what it prints, or give --scratch <label>.');
  const path = resolve(ROOT, where);
  if (/^([a-z]:)?[\\/]/i.test(where) || isAbsolute(where)) {
    if (/^c:/i.test(path)) throw new Error(`${where} is on drive C, which is nearly full: Windows itself stops working when it runs out. Scratch folders go in ${ROOT}/<label>.`);
  } else if (!isName(where)) {
    throw new Error(`"${where}" is not a label: use letters, digits, "-", "_" and "." with "/" between folders.`);
  }
  if (!isInside(path, ROOT)) throw new Error(`${where} is not a folder in ${ROOT}. Scratch folders go in ${ROOT}/<label>.`);
  return slashes(path);
}

/** The scratch folder, made ready: tmp/, profiles/, out/ and processes/ (the list of what was started). */
export function scratch(where) {
  const path = scratchPath(where);
  for (const part of ['tmp', 'profiles', 'out', 'processes']) mkdirSync(`${path}/${part}`, { recursive: true });
  return path;
}

// One PowerShell per run, kept waiting between looks: starting one takes seconds on a busy PC. It ends when this process does (its input closes).
const LOOKER = `$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false; $tab = [string][char]9
while ($null -ne [Console]::In.ReadLine()) { try {
  $o = Get-CimInstance Win32_OperatingSystem -Property TotalVirtualMemorySize, FreeVirtualMemory
  $lines = foreach ($p in (Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CreationDate, CommandLine)) { if ($p.CreationDate) {
    $command = ''; if ($p.Name -eq 'msedge.exe') { $command = ([string]$p.CommandLine) -replace '\\s', ' ' }
    [string]::Join($tab, @($p.ProcessId, $p.ParentProcessId, $p.CreationDate.ToFileTimeUtc(), $p.Name, $command)) } }
  [Console]::Out.WriteLine([string]::Join([string][char]10, $lines) + [char]10 + "done$tab$($o.TotalVirtualMemorySize)$tab$($o.FreeVirtualMemory)")
} catch { [Console]::Out.WriteLine("failed$tab$($_.Exception.Message -replace '\\s', ' ')") } }`;
let looker;

function startLooker() {
  const shell = join(process.env.SystemRoot ?? 'C:/Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe');
  const child = spawn(shell, ['-NoProfile', '-NonInteractive', '-Command', LOOKER], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  const me = { waiting: undefined, text: '' };
  const parts = [child, child.stdin, child.stdout];
  const settle = (error) => {
    const { waiting, text } = me;
    me.waiting = undefined;
    me.text = '';
    for (const part of parts) part.unref();
    if (waiting && error) waiting.no(error);
    else if (waiting) waiting.done(text);
  };
  child.stdout.setEncoding('utf8').on('data', (more) => { me.text += more; if (/(^|\n)(done|failed)\t[^\n]*\n$/.test(me.text.slice(-500))) settle(); });
  for (const part of parts) part.on('error', settle);
  child.on('exit', () => { looker = undefined; settle(new Error('PowerShell ended')); });
  me.ask = () => new Promise((done, no) => {
    for (const part of parts) part.ref();
    child.stdin.write('look\n');
    const late = setTimeout(() => child.kill(), 60_000);
    const over = (then) => (x) => { clearTimeout(late); then(x); };
    me.waiting = { done: over(done), no: over(no) };
  });
  return me;
}

/** Turns the answer of the PowerShell above into a look; an error when it makes no sense. */
export function readLook(text) {
  const lines = text.trim().split(/\r?\n/);
  const [end, total, free] = lines.pop().split('\t');
  if (end !== 'done') throw new Error(total ?? 'no answer');
  const processes = lines.map((line) => {
    const [pid, parent, started, name, command] = line.split('\t');
    return { pid: Number(pid), parent: Number(parent), started, name, command };
  });
  const memory = Math.round((1 - free / total) * 1000) / 10;
  if (!(memory > 0 && memory <= 100) || !processes.some((p) => p.pid === process.pid)) throw new Error('the answer makes no sense');
  return { memory, processes, browsers: processes.filter((p) => p.name.toLowerCase() === 'msedge.exe').length };
}

let last = Promise.resolve();
/**
 * A look at the PC: how much of the memory Windows may promise is in use (per cent; the same number as the counter
 * "\\Memory\\% Committed Bytes In Use", whose name differs by language) and every process. An error when it cannot be read.
 */
export function look() {
  const mine = last.then(() => (looker ??= startLooker()).ask()).then(readLook).catch((e) => {
    throw new Error(`The processes and the memory of this PC could not be read: ${e.message}`);
  });
  last = mine.catch(() => {});
  return mine;
}

/** A process with everything it started, itself last. Windows gives numbers out again, so a child must be younger than its parent. */
export function withChildren(root, processes) {
  const children = processes.filter((p) => p.parent === root.pid && p.pid !== root.pid && BigInt(p.started) >= BigInt(root.started));
  return [...children.flatMap((p) => withChildren(p, processes)), root];
}

/** The words of a Windows command line, by the rules programs read it with: quotes and the backslashes before them are taken off. */
export function words(command) {
  const list = [];
  const quote = /(\\*)"/y;
  let word;
  let quoted = false;
  for (let i = 0; i < command.length; i++) {
    quote.lastIndex = i;
    const slashed = quote.exec(command)?.[1].length;
    if (slashed !== undefined) {
      word = (word ?? '') + '\\'.repeat(slashed >> 1) + (slashed % 2 ? '"' : '');
      if (slashed % 2 === 0) quoted = !quoted;
      i += slashed;
    } else if (command[i] === ' ' && !quoted) {
      if (word !== undefined) list.push(word);
      word = undefined;
    } else word = (word ?? '') + command[i];
  }
  return word === undefined ? list : [...list, word];
}

/** The profile an Edge process was started with, whole; nothing when its command line names none. */
export const profileOf = (command) => words(command).findLast((w) => /^(--?|\/)user-data-dir=/i.test(w))?.replace(/^.*?=/, '');
export const plain = (path) => slashes(resolve(path)).toLowerCase().replace(/\/+$/, '');

/**
 * The processes of one browser: what it started, and every other that was started with exactly its profile. Both paths must be
 * full and the same from end to end: a profile called "edge", or one that begins like another, would name browsers of somebody else.
 */
export function browserProcesses({ pid, started, dir }, processes) {
  if (!isAbsolute(dir ?? '')) throw new Error(`"${dir}" is not the full path of a profile: which browser is meant cannot be told`);
  const root = started && processes.find((p) => p.pid === pid && p.started === started);
  const all = new Map((root ? withChildren(root, processes) : []).map((p) => [p.pid, p]));
  for (const p of processes) {
    const profile = p.name.toLowerCase() === 'msedge.exe' ? profileOf(p.command) : undefined;
    if (profile && isAbsolute(profile) && plain(profile) === plain(dir)) all.set(p.pid, p);
  }
  return [...all.values()];
}

const same = (a, b) => a.pid === b.pid && a.started === b.started;
export const stillThere = (list, processes) => list.filter((a) => processes.some((b) => same(a, b)));

/** Writes a process on the scratch folder's list, with the time it started, so that stop.mjs knows it again. */
export async function record(folder, pid, what, seen) {
  const found = (seen ?? await look()).processes.find((p) => p.pid === pid);
  if (!found) throw new Error(`Process ${pid} (${what}) is not running`);
  const entry = { pid, started: found.started, what };
  writeFileSync(`${folder}/processes/${pid}.json`, JSON.stringify(entry));
  return entry;
}
export const forget = (folder, pid) => rmSync(`${folder}/processes/${pid}.json`, { force: true });

/** The list, and the names of the records on it that cannot be read. */
export function records(folder) {
  const entries = [];
  const damaged = [];
  for (const f of readdirSync(`${folder}/processes`).filter((name) => name.endsWith('.json'))) {
    let entry;
    try { entry = JSON.parse(readFileSync(`${folder}/processes/${f}`, 'utf8')); } catch (e) { if (e.code === 'ENOENT') continue; }
    if (Number.isInteger(entry?.pid) && typeof entry.started === 'string') entries.push(entry); else damaged.push(f);
  }
  return { entries, damaged };
}
export const recorded = (folder) => records(folder).entries;

/** Ends processes by their number and looks again until they are gone. Gives back what is left. */
export async function end(list, seen) {
  let left = stillThere(list, (seen ?? await look()).processes);
  for (let i = 0; left.length && i < 5; i++) {
    for (const p of left) try { process.kill(p.pid, 'SIGKILL'); } catch { /* gone by now, or the next look shows it */ }
    await sleep(200);
    left = stillThere(list, (await look()).processes);
  }
  return left;
}

/** Takes a name on this PC that one process at a time can hold; Windows frees it when that process ends, however it ends. Gives a function that frees it, or nothing when it is taken. */
export function take(name) {
  return new Promise((done, no) => {
    const server = createPipe((s) => s.destroy());
    server.once('error', (e) => (e.code === 'EADDRINUSE' || e.code === 'EACCES' ? done(undefined) : no(e)));
    server.listen(`\\\\.\\pipe\\ktdash-check-${name}`, () => { server.unref(); done(() => new Promise((freed) => { server.close(freed); })); });
  });
}

/** Whether such a name is held at this moment. It only knocks, so it keeps nobody from taking the name. */
export const isTaken = (name) => new Promise((done) => {
  const pipe = connect(`\\\\.\\pipe\\ktdash-check-${name}`, () => { pipe.destroy(); done(true); });
  pipe.on('error', () => done(false));
});

/** Runs `run(arguments)` when the file is started from the command line; prints its answer as one JSON line. Exit code: 0, 1 when `run` says so (differences were found), 2 when it could not do its work. */
export async function cli(meta, run) {
  if (!process.argv[1] || realpathSync.native(process.argv[1]) !== realpathSync.native(fileURLToPath(meta.url))) return;
  let answer;
  let code = 0;
  try {
    ({ code = 0, ...answer } = await run(process.argv.slice(2)));
  } catch (e) {
    code = 2;
    answer = { error: e.message, ...(e.message.startsWith('No browser was started') ? { noBrowser: true } : {}) };
    say(process.env.KTDASH_CHECK_STACK ? e.stack : `Stopped: ${e.message}`);
  }
  const { stay, ...line } = answer;
  process.stdout.write(`${JSON.stringify(line)}\n`, () => { if (!stay) process.exit(code); });
}
