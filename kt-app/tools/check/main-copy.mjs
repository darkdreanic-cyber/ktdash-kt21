// A copy of one commit of the app's repository in the scratch folder: node main-copy.mjs <commit> <name>
// Never read "main's build" from the main checkout: at publish time it holds a merge that is not published yet.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { cli, isInside, plain, scratch, slashes } from './common.mjs';

const REPO = 'G:/Claude Code Environment/ktdash-kt21';
const run = promisify(execFile);

export async function mainCopy(commit, name, { scratch: label, repo = REPO } = {}) {
  if (!commit || !name) throw new Error('Which commit, and which folder? node main-copy.mjs ab23501 before');
  // HEAD is read in the main checkout, which holds main: a branch would be compared with main itself and look unchanged
  if (plain(repo) === plain(REPO) && /^(head|@)($|[~^{]|@\{)/i.test(commit)) throw new Error(`${commit} is read in the main checkout, where it is main: give the branch's name or a commit.`);
  const folder = scratch(label);
  const dest = slashes(resolve(folder, name));
  if (!isInside(dest, folder)) throw new Error(`${name} is not inside the scratch folder ${folder}`);
  if (existsSync(dest) && readdirSync(dest).length) throw new Error(`${dest} is not empty: files of an older copy would stay in it. Take another name.`);
  const git = async (...args) => (await run('git', ['-C', repo, ...args], { maxBuffer: 1 << 28 })).stdout;
  const id = (await git('rev-parse', '--verify', '--end-of-options', `${commit}^{commit}`)).trim();
  // A name nobody else uses: a file of that name beside the copy would be written over and removed
  const pack = `${dest}.${process.pid}-${Math.random().toString(36).slice(2, 8)}.tar`;
  mkdirSync(dest, { recursive: true });
  try {
    await git('archive', '--format=tar', `--output=${pack}`, id);
    await run(join(process.env.SystemRoot ?? 'C:/Windows', 'System32/tar.exe'), ['--options', 'hdrcharset=UTF-8', '-xf', pack, '-C', dest]);
  } finally {
    rmSync(pack, { force: true });
  }
  // Every file is there, byte for byte (a changed line end would rename the offline cache)
  const files = (await git('ls-tree', '-r', '-z', id)).split('\0').filter(Boolean).map((line) => /^(\d+) (\w+) (\w+)\t(.*)$/s.exec(line)).filter(([, , kind]) => kind === 'blob');
  const wrong = files.filter(([, , , hash, path]) => {
    let bytes;
    try { bytes = readFileSync(join(dest, path)); } catch { return true; }
    return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') !== hash;
  });
  if (!files.length || wrong.length) throw new Error(`The copy is not the commit: ${wrong.length} of ${files.length} files differ, such as ${wrong.slice(0, 3).map((f) => f[4]).join(', ')}`);
  return { commit: id, folder: dest, files: files.length };
}

await cli(import.meta, async (args) => {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { scratch: { type: 'string' }, repo: { type: 'string' } } });
  return { tool: 'main-copy', pid: process.pid, ...await mainCopy(positionals[0], positionals[1], values) };
});
