// Stops a process that a tool of this folder started, with everything that process started. Never another one.
//   node stop.mjs <pid>     node stop.mjs --all     node stop.mjs --list
import { readdirSync, rmSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { cli, end, forget, look, recorded, records, say, scratch, withChildren } from './common.mjs';

export async function stop(folder, pid) {
  const entry = recorded(folder).find((e) => e.pid === pid);
  if (!entry) throw new Error(`Process ${pid} is not on the list of ${folder}: this toolkit did not start it, so it is left alone`);
  const seen = await look();
  const root = seen.processes.find((p) => p.pid === pid && p.started === entry.started);
  // Windows gives numbers out again: a process that started at another time is somebody else's
  const list = root ? withChildren(root, seen.processes) : [];
  const left = await end(list, seen);
  if (left.length) throw new Error(`Process ${left.map((p) => p.pid).join(', ')} could not be stopped`);
  forget(folder, pid);
  return { pid, what: entry.what, stopped: list.map((p) => p.pid), ...(root ? {} : { note: 'it had ended already' }) };
}

/** Removes the throwaway profiles that a cut-off run left behind; those of a running browser stay. */
export async function sweep(folder) {
  const { processes } = await look();
  const old = readdirSync(`${folder}/profiles`).filter((f) => f.startsWith('throwaway-') && !processes.some((p) => p.command.includes(f)));
  for (const f of old) rmSync(`${folder}/profiles/${f}`, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  return old.length;
}

/** What is on the list, and whether it still runs. */
export async function list(folder) {
  const { processes } = await look();
  return recorded(folder).map((e) => ({ pid: e.pid, what: e.what, running: processes.some((p) => p.pid === e.pid && p.started === e.started) }));
}

/** Stops everything on the list. One that cannot be stopped, or a record that cannot be read, does not keep the others running: both are named. */
export async function stopAll(folder) {
  const { entries, damaged } = records(folder);
  const done = [];
  const failed = [];
  for (const { pid } of entries) try { done.push(await stop(folder, pid)); } catch (e) { failed.push({ pid, error: e.message }); }
  for (const f of damaged) say(`The record ${folder}/processes/${f} cannot be read, so it was passed over: see whether process ${f.replace('.json', '')} is yours and still runs, then remove the file.`);
  return { done, failed, damaged, profilesRemoved: await sweep(folder) };
}

await cli(import.meta, async (args) => {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { scratch: { type: 'string' }, all: { type: 'boolean' }, list: { type: 'boolean' } } });
  const folder = scratch(values.scratch);
  const { damaged } = records(folder);
  if (values.list) return { tool: 'stop', list: await list(folder), damaged, code: damaged.length ? 2 : 0 };
  if (!values.all && !positionals.length) throw new Error('Which process? node stop.mjs <pid>, --all or --list');
  if (values.all) { const all = await stopAll(folder); return { tool: 'stop', ...all, code: all.failed.length || all.damaged.length ? 2 : 0 }; }
  const done = [];
  for (const pid of positionals.map(Number)) done.push(await stop(folder, pid));
  return { tool: 'stop', done };
});
