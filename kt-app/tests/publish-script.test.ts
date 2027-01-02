// tools/release/publish.mjs pushes to the live site, so every way it must stop is tried here, on throwaway repositories only.
// Each case gets a copy of a small stand-in for this repository, with folders beside it as its remotes: no network, no browser.
// They are made in KTDASH_SCRATCH, or in KTDASH_CHECK (the check tools' folder, set by their env.sh; a label there is passed over, or the folder would be made
// inside kt-app), or in the wt/_scratch folder beside the main checkout, or, on another machine or in a copy without git, in the system's own.
// A copy without git must hold the whole repository, .github too: some cases read files outside kt-app.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { after, describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const SCRIPT = resolve(import.meta.dirname, '../tools/release/publish.mjs');
const ID = 'WP-90';
const BRANCH = 'wp/WP-90-stand-in';
const OTHER = 'wp/WP-91-somebody-else';

// ---- Where, and with a git that knows nothing of this computer's settings or of the repository around it ----

const wt = existsSync(resolve(import.meta.dirname, '../../.git')) ? resolve(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: import.meta.dirname, encoding: 'utf8' }).trim(), '../../wt') : undefined;
const given = isAbsolute(process.env.KTDASH_CHECK ?? '') ? process.env.KTDASH_CHECK : undefined;
const scratch = process.env.KTDASH_SCRATCH ?? given ?? (wt && existsSync(wt) ? join(wt, '_scratch/wp44') : tmpdir());
mkdirSync(scratch, { recursive: true });
const base = mkdtempSync(join(scratch, 'publish-'));
after(() => {
  // Windows may hold a file for a while (a virus scanner, a git that is just ending). That says nothing about the script: never a red test
  try { rmSync(base, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch (e) {
    console.log(`(The throwaway folder ${base} could not be removed, so it was left: ${(e as Error).message})`);
  }
});

writeFileSync(join(base, 'gitconfig'), [
  '[user]', '\tname = Stand-in', '\temail = stand-in@example.invalid', '[core]', '\tautocrlf = false', '[init]', '\tdefaultBranch = main', '',
].join('\n'));
const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && k !== 'NODE_TEST_CONTEXT' && k !== 'FORCE_COLOR'));
const env = { ...clean, GIT_CONFIG_GLOBAL: join(base, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_CEILING_DIRECTORIES: base };

const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
/** The same without holding up the other cases: most of this test's time is git */
const gitAside = async (cwd: string, ...args: string[]) => (await promisify(execFile)('git', args, { cwd, env, encoding: 'utf8' })).stdout.trim();
function put(root: string, files: Record<string, string>) {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
}

// ---- The stand-in: its kt-app does what FAKE asks, prints what the real one prints, and writes down what was run ----

const FAKE = String.raw`
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const [what] = process.argv.slice(2);
const ask = JSON.parse(process.env.FAKE || '{}');
if (process.env.FAKE_LOG) appendFileSync(process.env.FAKE_LOG, what + '\n');
const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);
if (what === 'check' || what === 'test') {
  console.log('ℹ tests 5\nℹ pass ' + (ask.failTests ? 4 : 5));
  if (ask.failTests) process.exit(1);
}
if (what === 'build') {
  const source = readFileSync('src/main.txt', 'utf8');
  rmSync('../app', { recursive: true, force: true });
  mkdirSync('../app/assets', { recursive: true });
  writeFileSync('../app/index.html', '<p>' + hash(source) + '</p>\n');
  writeFileSync('../app/assets/index-' + hash(source) + '.js', ask.lookbehind ? 'a = /' + ask.lookbehind + 'b)c/;\n' : 'a = 1;\n');
  writeFileSync('../sw.js', "var CACHE = 'ktdash21-" + hash(source) + "';\n");
  if (ask.stray) writeFileSync('../js/old.js', 'changed by the build\n');
  if (ask.edit) writeFileSync('../js/new.js', 'somebody is writing this\n');
  // Somebody commits on the branch while the release runs
  if (ask.moveBranch) {
    const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
    const ref = 'refs/heads/' + ask.moveBranch;
    git('update-ref', ref, git('commit-tree', ref + '^{tree}', '-p', ref, '-m', 'later'));
  }
}
if (what === 'sw') console.log('✔ sw.js is up to date: 2 app files, 0 data files, 3 files in all, cache x');
`;
const SITE = {
  '.github/workflows/check.yml': 'steps:\n  - with:\n      node-version: 1\n', // no Node this test can run on
  '.gitignore': 'node_modules/\nkt-app/public/data/\n',
  'CHANGELOG.md': '# Changelog\n\nNewest first.\n\n- **1 May 2026, second release:** Two.\n- **1 May 2026:** One.\n',
  'js/old.js': 'var a = 1;\n',
  'kt-app/src/main.txt': 'one\n',
  'kt-app/fake.mjs': FAKE,
  'kt-app/scripts/check-links.ts': "if (JSON.parse(process.env.FAKE || '{}').failLinks) { console.log('✘ index.html: js/gone.js is missing'); process.exit(1); }\nconsole.log('✔ links: 7 in 2 pages and 3 files in sw.js, none missing');\n",
  'kt-app/package.json': `${JSON.stringify({
    name: 'stand-in', private: true, type: 'module',
    scripts: { check: 'node fake.mjs check', test: 'node fake.mjs test', 'build:site': 'node fake.mjs build', 'check:sw': 'node fake.mjs sw' },
  }, null, 2)}\n`,
};

// ---- Something happens meanwhile: loaded into the script's own process, so that a case can choose the moment to the command ----

/** What happens right before the first command that starts with `before` */
interface Event { before: string; git?: string[][]; in?: string; write?: Record<string, string>; press?: boolean }
interface Meanwhile {
  events?: Event[];
  /** Runs the real npm */
  npm?: boolean;
  /** A file that is gone again after that many waits */
  gone?: { file: string; waits: number };
  /** Stands in for GitHub and the live site: what each question gets, one answer after another, the last one again and again */
  online?: { ask?: string[]; list?: string[]; watch?: string[]; view?: string[]; site?: string[]; look?: { status: number; stdout: string; stderr: string } };
  /** What git's clock says, in every case: without it, half past midnight on 25 December 2026, seven hours behind UTC */
  clock?: { seconds?: number; zone?: string };
}
const MEANWHILE = String.raw`
import cp from 'node:child_process';
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
const { events = [], gone, online, npm, clock = {} } = JSON.parse(readFileSync(process.env.MEANWHILE, 'utf8'));
// npm takes most of a case's time to start, and only says which line of package.json to run
const scripts = { 'npm run check': 'check', 'npm test': 'test', 'npm run build:site': 'build', 'npm run check:sw': 'sw' };
const real = cp.spawnSync;
const answer = (kind) => { const all = online[kind]; return all.length > 1 ? all.shift() : all[0]; };
const says = (stdout) => ({ status: 0, stdout, stderr: '' });
const fails = (stderr) => ({ status: 1, stdout: '', stderr });
function stranger(file, args, cwd) {
  if (!online) throw new Error('No stand-in for ' + file);
  const kind = file === 'curl' ? 'site' : args.includes('--commit') ? 'list' : args[1] === 'list' ? 'ask' : args[1];
  const a = answer(kind);
  appendFileSync(process.env.FAKE_LOG, kind + ' ' + a + '\n');
  if (a === 'error') return fails('no network');
  if (a.startsWith('raw:')) return says(a.slice(4)); // exit 0, and this text for an answer
  if (kind === 'ask') return says('[]');
  // Only the fields named after --json, as the real gh does
  const fields = args[args.indexOf('--json') + 1]?.split(',') ?? [];
  const only = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => fields.includes(k)));
  if (kind === 'list') {
    const headSha = args[args.indexOf('--commit') + 1];
    // 'both': the names as GitHub gave them on 24 Dec 2026. 'old names' and 'other names': the pages run is named by one field only, or by neither
    const [workflowName, name] = { 'old names': ['pages build and deployment', 'another'], 'other names': ['pages-build-deployment', 'another'] }[a] ?? ['pages-build-deployment', 'pages build and deployment'];
    const both = [{ workflowName: 'check', name: 'check', databaseId: 11, headSha }, { workflowName, name, databaseId: 12, headSha }];
    return says(JSON.stringify(a === 'none' ? [] : both.map(only)));
  }
  if (kind === 'watch') return says('');
  if (kind === 'view') { const [status, conclusion = ''] = a.split(' '); return says(JSON.stringify(only({ status, conclusion }))); }
  return says(a === 'new' ? readFileSync(cwd + '/sw.js', 'utf8') : "var CACHE = 'ktdash21-000000000000';");
}
cp.spawnSync = (file, args, opts) => {
  const command = [file, ...args].join(' ');
  // Whether each command ran hidden, in a file of its own: the lines of FAKE_LOG are compared exactly
  appendFileSync(process.env.FAKE_LOG + '.hidden', JSON.stringify([command, opts.windowsHide]) + '\n');
  for (const e of events.filter((e) => !e.done && command.startsWith(e.before))) {
    e.done = true;
    for (const [name, text] of Object.entries(e.write ?? {})) writeFileSync(name, text);
    for (const g of e.git ?? []) {
      const r = real('git', g, { cwd: e.in ?? opts.cwd, encoding: 'utf8' });
      if (r.status) throw new Error('git ' + g.join(' ') + ': ' + r.stderr);
    }
    if (e.press) process.emit('SIGINT');
  }
  if (file === 'gh' || file === 'curl') return stranger(file, args, opts.cwd);
  // The look at the live site would start a browser on the web: never from a test
  if (/live\.mjs$/.test(args[0])) { appendFileSync(process.env.FAKE_LOG, 'look\n'); return online.look ?? says('live look: played\n'); }
  // The real clock is never read: this file runs in every release, also when node and git name different days. Like git, it answers in UTC when TZ is set
  const { seconds = 1798183800, zone = '-0700' } = clock;
  if (command === 'git var GIT_COMMITTER_IDENT') return says('Stand-in <stand-in@example.invalid> ' + seconds + ' ' + (opts.env.TZ === undefined ? zone : '+0000') + '\n');
  if (online && command === 'git remote get-url origin') return says('https://github.com/Stand-In/site.git');
  if (!npm && scripts[command]) return real(process.execPath, ['fake.mjs', scripts[command]], { ...opts, shell: false });
  return real(file, args, opts);
};
syncBuiltinESMExports();
// Waiting takes no time, and the clock says it did
let waited = 0, waits = 0;
const now = Date.now;
Date.now = () => now() + waited;
Atomics.wait = (array, index, value, ms) => { waited += ms; if (gone && ++waits === gone.waits) rmSync(gone.file); return 'timed-out'; };
`;
writeFileSync(join(base, 'meanwhile.mjs'), MEANWHILE);

const template = join(base, 'template');
{
  const repo = join(template, 'repo');
  put(repo, SITE);
  git(template, 'init', '-q', repo);
  execFileSync(process.execPath, ['fake.mjs', 'build'], { cwd: join(repo, 'kt-app'), env });
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'What is live');
  git(repo, 'branch', OTHER);
  git(repo, 'checkout', '-qb', BRANCH);
  put(repo, { 'kt-app/src/main.txt': 'two\n', 'js/added.js': 'var b = 2;\n' });
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'The package');
  git(repo, 'checkout', '-q', 'main');
  for (const remote of ['origin', 'backup', 'disk']) {
    git(template, 'init', '-q', '--bare', `${remote}.git`);
    git(repo, 'remote', 'add', remote, `../${remote}.git`);
  }
  git(repo, 'push', '-q', 'origin', 'main');
  git(repo, 'fetch', '-q', 'origin'); // the first fetch also notes which branch is origin's HEAD
  for (const remote of ['backup', 'disk']) git(repo, 'push', '-q', remote, '--all');
}

interface Place { dir: string; repo: string; log: string; worktree: string; meanwhile: string }
let made = 0;
/** A copy of the stand-in, with the branch and another branch each in a worktree, as builders have them */
async function place(): Promise<Place> {
  const dir = join(base, `case ${++made}`);
  await cp(template, dir, { recursive: true });
  const p = { dir, repo: join(dir, 'repo'), log: join(dir, 'log.txt'), worktree: join(dir, 'wt-90'), meanwhile: join(dir, 'meanwhile.json') };
  writeFileSync(p.log, '');
  writeFileSync(p.meanwhile, '');
  writeFileSync(join(dir, 'package.md'), '');
  writeFileSync(`${p.log}.hidden`, '');
  await gitAside(p.repo, 'worktree', 'add', '-q', p.worktree, BRANCH);
  await gitAside(p.repo, 'worktree', 'add', '-q', join(dir, 'wt-91'), OTHER);
  put(p.worktree, { 'node_modules/x.js': '' });
  return p;
}

/** Every branch, tag and remote branch with its commit. Read from the files: starting git for each would take most of this test's time. */
function refs(gitDir: string): Record<string, string> {
  const all: Record<string, string> = {};
  const packed = join(gitDir, 'packed-refs');
  if (existsSync(packed)) for (const [, commit, name] of readFileSync(packed, 'utf8').matchAll(/^([0-9a-f]{40}) (\S+)$/gm)) all[name] = commit;
  for (const f of readdirSync(join(gitDir, 'refs'), { recursive: true, withFileTypes: true })) {
    const path = join(f.parentPath, f.name);
    if (f.isFile()) all[path.slice(gitDir.length + 1).replaceAll('\\', '/')] = readFileSync(path, 'utf8').trim();
  }
  return all;
}

/** Everything a release could disturb: the state of the checkout, every file in it, every ref here and on the remotes, the worktrees */
async function picture(p: Place) {
  const files: Record<string, string> = {};
  for (const f of readdirSync(p.repo, { recursive: true, withFileTypes: true })) {
    const path = join(f.parentPath, f.name).slice(p.repo.length + 1).replaceAll('\\', '/');
    if (f.isFile() && !path.startsWith('.git/')) files[path] = createHash('sha256').update(readFileSync(join(p.repo, path))).digest('hex');
  }
  return {
    status: await gitAside(p.repo, 'status', '--porcelain=v2', '--branch', '--ignored', '--untracked-files=all'), // with the branch and commit checked out
    merging: existsSync(join(p.repo, '.git/MERGE_HEAD')),
    refs: refs(join(p.repo, '.git')), worktrees: readdirSync(join(p.repo, '.git/worktrees')),
    remotes: ['origin', 'backup', 'disk'].map((r) => refs(join(p.dir, `${r}.git`))),
    files,
  };
}

/** Linux starts no program with an argument or a variable of 131,072 bytes ("spawn E2BIG"). Windows does, so a case that hands on a long text would be red on GitHub only. */
function fits(args: string[], vars: NodeJS.ProcessEnv) {
  const long = [...args.map((a) => ['An argument', a]), ...Object.entries(vars).map(([k, v]) => [`The variable ${k}`, `${k}=${v}`])].find(([, text]) => Buffer.byteLength(text) > 100_000);
  if (long) throw new Error(`${long[0]} holds ${Buffer.byteLength(long[1])} bytes, and Linux takes no more than about 131,000: put the text into a file and hand on its path.`);
}

interface Result { code: number | null; out: string; err: string; ran: string[] }
const ARGS = ['--branch', BRANCH, '--id', ID, '--merge-message', 'The package, "in the user\'s terms" (WP-90)', '--changelog', 'A $new & <better> thing.'];
function publish(p: Place, args: string[] = [], ask: Record<string, unknown> = {}, meanwhile: Meanwhile = {}, more: Record<string, string> = {}): Promise<Result> {
  return new Promise((done, fail) => {
    const offline = meanwhile.online ? [] : ['--offline'];
    writeFileSync(p.meanwhile, JSON.stringify(meanwhile)); // a file, because it can hold a large one
    const all = ['--import', pathToFileURL(join(base, 'meanwhile.mjs')).href, SCRIPT, '--repo', p.repo, ...ARGS, ...offline, ...args];
    const vars = { ...env, ...more, FAKE: JSON.stringify(ask), FAKE_LOG: p.log, MEANWHILE: p.meanwhile };
    fits(all, vars);
    const child = spawn(process.execPath, all, { cwd: p.dir, env: vars });
    let out = '', err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', fail);
    child.on('close', (code) => done({ code, out, err, ran: readFileSync(p.log, 'utf8').split('\n').filter(Boolean) }));
  });
}
const CACHE = `ktdash21-${createHash('sha256').update('two\n').digest('hex').slice(0, 12)}`;
/** A package file with these verdicts on the branch as it stands now */
function reviewed(p: Place, verdicts = ['publish', 'publish']): string[] {
  const tip = refs(join(p.repo, '.git'))[`refs/heads/${BRANCH}`].slice(0, 8);
  writeFileSync(join(p.dir, 'package.md'), `# WP-90\n\n## Review\n\n${verdicts.map((v, i) => `### Reader ${i + 1}, 1 Jan 2027: \`${v}\`\n\nRead at \`${tip}\`.\n\n`).join('')}`);
  return ['--package', join(p.dir, 'package.md')];
}
const forReal = (p: Place) => ['--publish', ...reviewed(p), '--commit', refs(join(p.repo, '.git'))[`refs/heads/${BRANCH}`], '--trailer', 'Co-Authored-By: A Model <model@example.invalid>',
  '--release-name', 'third release', '--expect-main', git(p.repo, 'rev-parse', 'origin/main'), '--expect-tests', '5', '--expect-cache', CACHE];
const last = (r: Result) => JSON.parse(r.out.trim().split('\n').at(-1)!);

/** It stops with this sentence, and nothing anywhere is different from before */
async function stops(p: Place, sentence: RegExp, args: string[] = [], ask: Record<string, unknown> = {}, meanwhile: Meanwhile = {}): Promise<Result> {
  const before = await picture(p);
  const r = await publish(p, args, ask, meanwhile);
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.err, sentence);
  assert.match(r.err, /othing was pushed/);
  assert.deepEqual(await picture(p), before);
  return r;
}

describe('the publish script', { concurrency: 10 }, () => {
  test('a clean rehearsal runs to the end and leaves the checkout exactly as before', async () => {
    const p = await place();
    put(p.repo, { 'kt-app/node_modules/y.js': 'kept', 'kt-app/public/data/mine.json': 'kept' });
    const before = await picture(p);
    const r = await publish(p, ['--expect-tests', '5', '--worktree', p.worktree], {}, { npm: true });
    assert.equal(r.code, 0, r.out + r.err);
    assert.deepEqual(await picture(p), before);
    assert.deepEqual(r.ran, ['check', 'build', 'test', 'sw']);
    const facts = last(r);
    assert.match(facts.mergeCommit, /^[0-9a-f]{40}$/);
    assert.match(facts.cache, /^ktdash21-[0-9a-f]{12}$/);
    assert.deepEqual({ ...facts, mergeCommit: '', cache: '' }, { id: ID, mode: 'rehearsal', mergeCommit: '', releaseCommit: null, tests: 5, cache: '', files: 3, links: 7, runs: null, left: [], leftOut: [] });
    assert.match(r.out, /Without --expect-cache nothing was compared/);
    assert.match(r.out, /^4\. .*\n {3}ATTENTION: These tests ran on Node [\d.]+, and GitHub's check runs Node 1: /m);
    assert.match(r.out, /^merged as: The package, "in the user's terms" \(WP-90\)\nWith --publish this would be committed as /m);
    assert.match(r.out, /with this line in CHANGELOG\.md:\n {2}- \*\*25 December 2026:\*\* A \$new & <better> thing\.\n/);
  });

  test('this test starts the script with nothing that is too long for Linux, where GitHub runs it', async () => {
    const p = await place();
    const long = 'x'.repeat(100_001);
    await assert.rejects(publish(p, [long]), /^Error: An argument holds 100001 bytes, and Linux takes no more/);
    await assert.rejects(publish(p, [], { long }), /^Error: The variable FAKE holds \d+ bytes, and Linux/);
    await assert.rejects(publish(p, [], {}, {}, { LONG: 'é'.repeat(50_001) }), /^Error: The variable LONG holds 100007 bytes, and Linux/);
    fits(['x'.repeat(100_000)], {});
    assert.equal(readFileSync(p.log, 'utf8'), '', 'nothing was started');
  });

  test('a dirty checkout stops it, whatever kind of work is open there', async () => {
    const p = await place();
    for (const [name, text] of [['js/old.js', 'mine\n'], ['js/mine.js', 'mine\n'], ['app/assets/mine.js', 'mine\n']]) {
      const was = existsSync(join(p.repo, name)) ? readFileSync(join(p.repo, name)) : null;
      put(p.repo, { [name]: text });
      assert.deepEqual((await stops(p, new RegExp(`is not clean.*${name}`))).ran, []);
      if (was) writeFileSync(join(p.repo, name), was); else rmSync(join(p.repo, name));
    }
    git(p.repo, 'update-index', '--assume-unchanged', 'js/old.js'); // git status no longer mentions this one
    put(p.repo, { 'js/old.js': 'mine\n' });
    await stops(p, /not to look at changes in js\/old\.js/);
  });

  test('files that git ignores stop it when the merge or the build would destroy them', async () => {
    const p = await place();
    put(p.worktree, { 'kt-app/public/data/pack.json': 'theirs' });
    git(p.worktree, 'add', '-f', 'kt-app/public/data/pack.json');
    git(p.worktree, 'commit', '-qm', 'A file git ignores');
    put(p.repo, { 'kt-app/public/data/pack.json': 'mine' });
    assert.deepEqual((await stops(p, /would overwrite them: kt-app\/public\/data\/pack\.json/)).ran, []);
    rmSync(join(p.repo, 'kt-app/public'), { recursive: true });
    put(p.repo, { 'app/node_modules/mine.js': 'mine' });
    assert.deepEqual((await stops(p, /build would delete: app\/node_modules\/mine\.js/)).ran, []);
  });

  test('main behind origin stops it', async () => {
    const p = await place();
    git(p.dir, 'clone', '-q', 'origin.git', 'elsewhere');
    put(join(p.dir, 'elsewhere'), { 'js/old.js': 'newer\n' });
    git(join(p.dir, 'elsewhere'), 'commit', '-qam', 'Published from somewhere else');
    git(join(p.dir, 'elsewhere'), 'push', '-q', 'origin', 'main');
    git(p.repo, 'fetch', '-q', 'origin'); // so that the fetch of the script itself changes nothing in the picture
    assert.deepEqual((await stops(p, /they must be the same/)).ran, []);
    git(p.repo, 'update-ref', 'refs/remotes/origin/main', 'main'); // and when only origin knows of it
    const r = await publish(p);
    assert.match(r.err, /they must be the same/);
  });

  test('a release that is under way or was left unfinished stops it', async () => {
    const p = await place();
    git(p.repo, 'tag', 'before-WP-89');
    assert.deepEqual((await stops(p, /before-WP-89 exists/)).ran, []);
  });

  test('a branch that is not at the reviewed commit stops it, and publishing without naming one does too', async () => {
    const p = await place();
    const main = git(p.repo, 'rev-parse', 'main');
    assert.deepEqual((await stops(p, /not at the reviewed commit/, ['--commit', main])).ran, []);
    await stops(p, /Missing: --commit, --trailer, --expect-main, --expect-tests, --expect-cache\./, ['--publish']);
    await stops(p, /--commit must be the reviewed commit/, ['--commit', BRANCH]);
    await stops(p, /name it with --worktree/, forReal(p));
  });

  test('an id may carry one digit after its letter, and the branch must be of exactly that id', async () => {
    const p = await place();
    for (const id of ['WP-90a12', 'WP-90a0', 'WP-90ab', 'WP-90A1', 'WP-90-1', 'WP-90a1-x', 'WP-a1', 'wp-90a1']) {
      assert.deepEqual((await stops(p, /--id must be the id of one package or part, such as/, ['--id', id, '--branch', `wp/${id}-stand-in`])).ran, [], id);
    }
    // Both shapes are right here, but the branch is another part's
    for (const [id, branch] of [['WP-90a', 'wp/WP-90a1-stand-in'], ['WP-90a1', 'wp/WP-90a-stand-in'], ['WP-90a1', 'wp/WP-90a2-stand-in'], ['WP-90', 'wp/WP-90a1-stand-in'], ['WP-90a1', 'wp/WP-90a1']]) {
      assert.deepEqual((await stops(p, new RegExp(`${branch} is not a branch of ${id}\\.`), ['--id', id, '--branch', branch])).ran, [], `${id} with ${branch}`);
    }
    git(p.worktree, 'branch', '-m', BRANCH, 'wp/WP-90a1-stand-in');
    const r = await publish(p, ['--id', 'WP-90a1', '--branch', 'wp/WP-90a1-stand-in']);
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /Rehearsal passed\./);
    assert.match(r.out, /this would be committed as "Rebuild the site for WP-90a1":/);
    assert.equal(git(p.repo, 'tag'), '');
  });

  test('a merge conflict stops it and leaves no half merge', async () => {
    const p = await place();
    put(p.repo, { 'kt-app/src/main.txt': 'three\n' });
    git(p.repo, 'commit', '-qam', 'Another package');
    git(p.repo, 'push', '-q', 'origin', 'main');
    const r = await stops(p, /does not merge into main.*main\.txt/);
    assert.deepEqual(r.ran, []);
    assert.equal((await picture(p)).merging, false);
  });

  test('failing tests stop it before anything is built', async () => {
    assert.deepEqual((await stops(await place(), /"npm run check" failed/, [], { failTests: true })).ran, ['check']);
  });

  test('another number of tests than expected stops it before anything is built', async () => {
    assert.deepEqual((await stops(await place(), /5 tests ran, not the expected 6/, ['--expect-tests', '6'])).ran, ['check']);
  });

  test('a missing file behind a link stops it', async () => {
    await stops(await place(), /"node scripts\/check-links\.ts" failed/, [], { failLinks: true });
  });

  test('another cache name than the reviewers saw stops it', async () => {
    await stops(await place(), /not ktdash21-0123456789ab: these are not the files that were reviewed/, ['--expect-cache', 'ktdash21-0123456789ab']);
  });

  test('a lookbehind in the built files stops it', async () => {
    const p = await place();
    for (const lookbehind of ['(?<=', '(?<!']) await stops(p, /holds a lookbehind/, [], { lookbehind });
  });

  test('a file changed outside app/ and sw.js stops it, and is left for somebody to look at', async () => {
    const p = await place();
    const before = await picture(p);
    for (const [ask, file, text] of [[{ stray: true }, 'js/old.js', 'changed by the build\n'], [{ edit: true }, 'js/new.js', 'somebody is writing this\n']] as const) {
      const r = await publish(p, [], ask);
      assert.equal(r.code, 1);
      assert.match(r.err, new RegExp(`outside app/ and sw\\.js changed.*${file}.*Nothing was pushed.*left alone.*${file}`));
      assert.equal(readFileSync(join(p.repo, file), 'utf8'), text);
      if (file === 'js/old.js') git(p.repo, 'checkout', '--', file); else rmSync(join(p.repo, file));
      assert.deepEqual(await picture(p), before);
    }
  });

  test('--publish pushes exactly one merge and one rebuild, with the changelog line on top', async () => {
    const p = await place();
    const before = git(p.repo, 'rev-parse', 'main');
    const tip = git(p.repo, 'rev-parse', BRANCH);
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { npm: true });
    assert.equal(r.code, 0, r.out + r.err);
    const facts = last(r);
    for (const remote of ['origin', 'backup', 'disk']) {
      const bare = join(p.dir, `${remote}.git`);
      assert.equal(git(bare, 'rev-parse', 'main'), facts.releaseCommit);
      assert.equal(git(bare, 'rev-list', '--first-parent', `${before}..main`), `${facts.releaseCommit}\n${facts.mergeCommit}`);
      assert.equal(git(bare, 'rev-list', '--count', `${before}..main`), '3'); // and the one commit of the branch
      assert.equal(git(bare, 'tag'), '');
    }
    assert.equal(git(join(p.dir, 'origin.git'), 'branch', '--format=%(refname:short)'), 'main');
    assert.equal(git(p.repo, 'log', '-1', '--format=%P|%B', facts.mergeCommit), `${before} ${tip}|The package, "in the user's terms" (WP-90)`);
    assert.equal(git(p.repo, 'log', '-1', '--format=%P|%B', facts.releaseCommit), `${facts.mergeCommit}|Rebuild the site for WP-90\n\nCo-Authored-By: A Model <model@example.invalid>`);
    const changed = git(p.repo, 'diff', '--name-only', '--no-renames', facts.mergeCommit, facts.releaseCommit).split('\n');
    assert.ok(changed.includes('sw.js') && changed.includes('CHANGELOG.md') && changed.every((f) => /^(app\/.*|sw\.js|CHANGELOG\.md)$/.test(f)), changed.join());
    assert.match(readFileSync(join(p.repo, 'CHANGELOG.md'), 'utf8'),
      /^# Changelog\n\nNewest first\.\n\n- \*\*25 December 2026, third release:\*\* A \$new & <better> thing\.\n- \*\*1 May 2026, second release:\*\* Two\.\n- \*\*1 May 2026:\*\* One\.\n$/);
    assert.equal(git(p.repo, 'status', '--porcelain'), '');
    assert.match(r.out, /Skipped \(--offline\)/);
    assert.match(r.out, /9\. Committed as [0-9a-f]{7}\n {3}with this line in CHANGELOG\.md:\n {2}- \*\*25 December 2026, third release:\*\* A \$new & <better> thing\.\n/);
  });

  test('--publish removes the named worktree and branch and nothing else', async () => {
    const p = await place();
    const listed = () => ({
      branches: git(p.repo, 'branch', '--format=%(refname:short)').split('\n'), tags: git(p.repo, 'tag'),
      worktrees: git(p.repo, 'worktree', 'list').split('\n').length, folders: readdirSync(p.dir).sort(),
      kept: ['backup', 'disk'].map((r) => git(join(p.dir, `${r}.git`), 'branch', '--format=%(refname:short)').split('\n')),
    });
    const before = listed();
    assert.ok(before.branches.includes(BRANCH) && before.kept.every((b) => b.includes(BRANCH)));
    assert.equal((await publish(p, [...forReal(p), '--worktree', p.worktree])).code, 0);
    const without = (all: string[], one: string) => all.filter((x) => x !== one);
    assert.deepEqual(listed(), {
      branches: without(before.branches, BRANCH), tags: '', worktrees: before.worktrees - 1,
      folders: without(before.folders, 'wt-90'), kept: before.kept.map((b) => without(b, BRANCH)),
    });
  });

  test('a worktree that holds something of its own, or is another branch\'s, stops it at the start', async () => {
    const p = await place();
    const args = [...forReal(p), '--worktree', p.worktree];
    put(p.worktree, { 'notes.txt': 'mine' });
    assert.deepEqual((await stops(p, /not committed: notes\.txt/, args)).ran, []);
    rmSync(join(p.worktree, 'notes.txt'));
    put(p.worktree, { 'kt-app/public/data/pack.json': 'mine' });
    await stops(p, /would be lost with it: kt-app\/public/, args);
    await stops(p, /would be lost with it: kt-app\/public/, [...forReal(p), '--worktree', relative(p.dir, p.worktree)]); // from where the script was started
    await stops(p, /is not the worktree of/, [...forReal(p), '--worktree', join(p.dir, 'wt-91')]);
    assert.ok(existsSync(join(p.worktree, 'kt-app/public/data/pack.json')));
  });

  test('the note of the design plugin in a worktree does not stop it, and anything beside that note does', async () => {
    const p = await place();
    const args = ['--worktree', p.worktree];
    // As the plugin writes it: into the list of ignored files that all worktrees share
    writeFileSync(join(p.repo, '.git/info/exclude'), '.impeccable/hook.cache.json\n.impeccable/hook.pending.json\n.impeccable/config.local.json\n');
    put(p.worktree, { '.impeccable/hook.cache.json': '{}' });
    const r = await publish(p, args);
    assert.equal(r.code, 0, r.out + r.err);
    assert.ok(existsSync(join(p.worktree, '.impeccable/hook.cache.json')), 'a rehearsal takes nothing away');
    put(p.worktree, { '.impeccable/config.local.json': '{}' });
    await stops(p, /would be lost with it: \.impeccable\/config\.local\.json\./, args);
    rmSync(join(p.worktree, '.impeccable/config.local.json'));
    const exclude = readFileSync(join(p.repo, '.git/info/exclude'));
    // The whole folder ignored: git then names the folder alone, and what lies in it is not known
    writeFileSync(join(p.repo, '.git/info/exclude'), '.impeccable/\n');
    await stops(p, /would be lost with it: \.impeccable\/\./, args);
    writeFileSync(join(p.repo, '.git/info/exclude'), exclude);
    const out = await publish(p, [...forReal(p), ...args]);
    assert.equal(out.code, 0, out.out + out.err);
    assert.ok(!existsSync(p.worktree), 'git removes the worktree with the note in it');
  });

  test('a locked worktree stops it at the start, not after the push', async () => {
    const p = await place();
    git(p.repo, 'worktree', 'lock', '--reason', 'on a stick', p.worktree);
    assert.deepEqual((await stops(p, /is locked \(on a stick\)/, [...forReal(p), '--worktree', p.worktree])).ran, []);
  });

  test('work written into the worktree while the release runs stays, and the release still ends with its facts', async () => {
    const p = await place();
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'npm run build:site', write: { [join(p.worktree, 'notes.txt')]: 'mine' } }] });
    assert.equal(r.code, 1);
    assert.match(r.err, /^NOT TIDIED UP\. .*is out; only the tidying is left\. .*not committed: notes\.txt/);
    assert.equal(readFileSync(join(p.worktree, 'notes.txt'), 'utf8'), 'mine');
    assert.equal(last(r).releaseCommit, git(join(p.dir, 'origin.git'), 'rev-parse', 'main'));
    assert.equal(git(p.repo, 'tag'), '');
    assert.ok(git(p.repo, 'rev-parse', BRANCH));
  });

  test('a branch that is not merged is never deleted', async () => {
    const p = await place();
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], { moveBranch: BRANCH });
    assert.equal(r.code, 1);
    assert.match(r.err, /is out; only the tidying is left\. .*holds commits that main does not have, so neither it nor its worktree was deleted/);
    assert.deepEqual(last(r).left, [`the folder ${p.worktree}`, `the branch ${BRANCH}`, 'the branch on backup', 'the branch on disk']);
    const tip = git(p.repo, 'rev-parse', BRANCH);
    assert.equal(git(p.repo, 'log', '-1', '--format=%s', tip), 'later');
    for (const remote of ['backup', 'disk']) assert.equal(git(join(p.dir, `${remote}.git`), 'rev-parse', BRANCH), tip);
    assert.ok(existsSync(join(p.worktree, 'kt-app/src/main.txt')));
  });

  test('a push that origin refuses changes nothing anywhere', async () => {
    const p = await place();
    const hook = join(p.dir, 'origin.git/hooks/pre-receive');
    put(dirname(hook), { 'pre-receive': '#!/bin/sh\necho no >&2\nexit 1\n' });
    if (process.platform !== 'win32') execFileSync('chmod', ['+x', hook]);
    const r = await stops(p, /The push to origin failed/, [...forReal(p), '--worktree', p.worktree]);
    assert.deepEqual(r.ran, ['check', 'build', 'test', 'sw', 'sw']); // it did get as far as the push
  });

  const anotherWay = (p: Place, remote: string, branch: string) => {
    const bare = join(p.dir, `${remote}.git`);
    const theirs = git(bare, 'commit-tree', 'main^{tree}', '-m', 'another way');
    git(bare, 'update-ref', `refs/heads/${branch}`, theirs);
    return theirs;
  };

  test('a backup or a disk that refuses the branch of the package, or main, stops it before the tests, the rehearsal too', async () => {
    for (const [remote, branch] of [['backup', BRANCH], ['disk', BRANCH], ['disk', 'main']]) {
      const p = await place();
      anotherWay(p, remote, branch);
      for (const args of [[], [...forReal(p), '--worktree', p.worktree]]) {
        assert.deepEqual((await stops(p, new RegExp(`${remote} refuses ${branch}: \\[rejected\\].*${branch === 'main' ? 'Look at that remote' : `git branch -m ${BRANCH} ${BRANCH}-2`}`), args)).ran, []);
      }
    }
  });

  test('a backup that refuses the branch of another package gets everything else, and the end names what it did not get', async () => {
    const p = await place();
    const theirs = anotherWay(p, 'backup', OTHER);
    const was = await picture(p);
    const trial = await publish(p);
    assert.equal(trial.code, 0, trial.out + trial.err);
    assert.deepEqual(last(trial).leftOut, [`${OTHER} on backup`]);
    assert.deepEqual(await picture(p), was);
    const later = git(join(p.dir, 'wt-91'), 'commit-tree', `${OTHER}^{tree}`, '-p', OTHER, '-m', 'later');
    git(join(p.dir, 'wt-91'), 'reset', '-q', '--hard', later);
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree]);
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, new RegExp(`ATTENTION: NOT backed up, because the remote refuses them: ${OTHER} on backup\\.`));
    assert.deepEqual(last(r).leftOut, [`${OTHER} on backup`]);
    assert.equal(git(join(p.dir, 'backup.git'), 'rev-parse', OTHER), theirs, 'never forced');
    assert.equal(git(join(p.dir, 'disk.git'), 'rev-parse', OTHER), later, 'the other backup has it');
    for (const remote of ['backup', 'disk']) assert.equal(git(join(p.dir, `${remote}.git`), 'rev-parse', 'main'), last(r).releaseCommit);
  });

  /** A commit on the other package's branch with one more file */
  const theirFile = (p: Place, path: string, size: number) => {
    const wt = join(p.dir, 'wt-91');
    put(wt, { [path]: 'x'.repeat(size) });
    git(wt, 'add', '-f', path);
    git(wt, 'commit', '-qm', 'A file');
    return git(wt, 'rev-parse', '--short=7', 'HEAD');
  };

  test('a large new file on any branch here stops it before the tests, also when a later commit takes it out again', async () => {
    const p = await place();
    theirFile(p, 'data/pack.json', 400_000); // the site's own data may be large
    theirFile(p, 'kt-app/small.json', 299_000);
    assert.equal((await publish(p)).code, 0);
    writeFileSync(p.log, '');
    const commit = theirFile(p, 'kt-app/tools/pages.json', 300_001);
    git(join(p.dir, 'wt-91'), 'rm', '-q', 'kt-app/tools/pages.json');
    git(join(p.dir, 'wt-91'), 'commit', '-qm', 'Out again');
    const named = new RegExp(`kt-app/tools/pages\\.json \\(300001 bytes\\) in commit ${commit} on ${OTHER}`);
    for (const args of [[], [...forReal(p), '--worktree', p.worktree]]) assert.deepEqual((await stops(p, named, args)).ran, []);
    const r = await publish(p, ['--judged-large', 'kt-app/tools/pages.json: a table of our own, seen by the architect']);
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, named);
  });

  test('a large file somebody commits while the tests run does not reach a backup', async () => {
    const p = await place();
    const wt = join(p.dir, 'wt-91');
    const file = { [join(wt, 'store.json')]: 'x'.repeat(400_000) };
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'npm run build:site', in: wt, write: file, git: [['add', 'store.json'], ['commit', '-qm', 'A store']] }] });
    assert.equal(r.code, 1);
    assert.match(r.err, /too large to go to the backups unseen: store\.json .*Nothing was pushed/);
    assert.equal(git(join(p.dir, 'origin.git'), 'rev-parse', 'main'), git(p.repo, 'rev-parse', 'main'));
  });

  test('words for one large file let no other through, and a store of book text stops it at any size', async () => {
    const p = await place();
    const wt = join(p.dir, 'wt-91');
    theirFile(p, 'kt-app/table.json', 310_000);
    const args = [...forReal(p), '--worktree', p.worktree, '--judged-large', 'kt-app/table.json: a table of our own'];
    const r = await publish(p, args, {}, { events: [{ before: 'npm run build:site', in: wt, write: { [join(wt, 'table.json')]: 'x'.repeat(400_000) }, git: [['add', 'table.json'], ['commit', '-qm', 'A store']] }] });
    assert.equal(r.code, 1);
    assert.match(r.err, /unseen: table\.json \(400000 bytes\)/); // the end of a judged path is not that path
    const q = await place();
    for (let i = 1; i <= 8; i++) theirFile(q, `kt-app/tests/store/A book/p000${i}.txt`, 900 + i); // not the same bytes twice: git lists those once
    await stops(q, /p000\d\.txt \(90\d bytes\) in commit [0-9a-f]{7} on .* and 3 more\. /);
  });

  test('what comes onto a branch after the last look is not sent', async () => {
    const p = await place();
    const wt = join(p.dir, 'wt-91');
    const was = git(p.repo, 'rev-parse', OTHER);
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git push origin', in: wt, write: { [join(wt, 'store.json')]: 'x'.repeat(400_000) }, git: [['add', 'store.json'], ['commit', '-qm', 'A store']] }] });
    assert.equal(r.code, 0, r.out + r.err);
    assert.notEqual(git(p.repo, 'rev-parse', OTHER), was);
    for (const remote of ['backup', 'disk']) assert.equal(git(join(p.dir, `${remote}.git`), 'rev-parse', OTHER), was);
  });

  test('main that moved since the rehearsal stops it before the tests, and so does a branch name in other capitals', async () => {
    const p = await place();
    const args = [...forReal(p), '--worktree', p.worktree];
    put(p.repo, { 'js/mid.js': 'var m = 1;\n' });
    git(p.repo, 'add', 'js/mid.js');
    git(p.repo, 'commit', '-qm', 'Another release');
    git(p.repo, 'push', '-q', 'origin', 'main');
    assert.deepEqual((await stops(p, /and the rehearsal ran on [0-9a-f]{7}: another release went out since\. Rehearse again/, args)).ran, []);
    assert.deepEqual((await stops(p, /There is no branch wp\/WP-90-STAND-IN here/, ['--branch', BRANCH.replace('stand-in', 'STAND-IN')])).ran, []);
  });

  test('the block names a file the readers saw changed and the release no longer changes', async () => {
    const p = await place();
    put(p.worktree, { 'js/extra.js': 'var e = 1;\n' });
    git(p.worktree, 'add', 'js/extra.js');
    git(p.worktree, 'commit', '-qm', 'Seen');
    const seen = git(p.repo, 'rev-parse', BRANCH);
    git(p.worktree, 'rm', '-q', 'js/extra.js');
    git(p.worktree, 'commit', '-qm', 'Out again');
    assert.equal((await publish(p, ['--leave', join(p.dir, 'l.md'), '--seen', seen])).code, 0);
    assert.match(readFileSync(join(p.dir, 'l.md'), 'utf8'), /which the readers saw; not the same there: `js\/extra\.js`\./);
  });

  test('a real publish needs two verdicts at the commit that goes out, and none against it, or a person who judged', async () => {
    const p = await place();
    const args = [...forReal(p), '--worktree', p.worktree];
    for (const [all, said] of [[['publish'], /Found: 1 `publish`/], [['publish', 'publish', 'fix first'], /AGAINST IT at this commit: "Reader 3/]] as const) {
      reviewed(p, [...all]);
      assert.deepEqual((await stops(p, said, args)).ran, []);
    }
    reviewed(p);
    put(p.worktree, { 'js/added.js': 'var b = 3;\n' });
    git(p.worktree, 'commit', '-qam', 'After the readers');
    const without = args.filter((a, i) => a !== '--commit' && args[i - 1] !== '--commit');
    await stops(p, /Found: 0 `publish` at [0-9a-f]{7}; 2 more verdicts do not name this commit/, [...without, '--commit', git(p.worktree, 'rev-parse', 'HEAD')]);
    await stops(p, /must be who judged it and why, in words/, ['--judged-verdicts', 'yes']);
    const r = await publish(p, ['--package', join(p.dir, 'package.md')]);
    assert.equal(r.code, 0, 'a rehearsal counts and says so');
    assert.match(r.out, /Verdicts: 0 `publish`/);
  });

  test('the block "Before leave" comes from the rehearsal itself, and is never written over something', async () => {
    const p = await place();
    const block = join(p.dir, 'leave.md');
    const seen = git(p.repo, 'rev-parse', BRANCH);
    put(p.worktree, { 'js/added.js': 'var b = 3;\n' });
    git(p.worktree, 'commit', '-qam', 'After the readers');
    const tip = git(p.repo, 'rev-parse', BRANCH);
    writeFileSync(join(p.repo, '.git/ktdash-tests'), `${git(p.repo, 'rev-parse', 'main')} 3\n`);
    const r = await publish(p, [...reviewed(p), '--leave', block, '--seen', seen.slice(0, 7)]);
    assert.equal(r.code, 0, r.out + r.err);
    const text = readFileSync(block, 'utf8');
    for (const part of [`### Before leave, 25 December 2026 (written by publish.mjs)`, `Rehearsal of \`${tip}\``, `\`${JSON.stringify(last(r))}\``, '2 `publish` at', 'main has 3, so +2', 'origin, backup, disk take everything',
      `2 of 2 files of the package go out as they are at the branch, \`${tip.slice(0, 8)}\``, `1 of 2 files of the package go out as they are at \`${seen.slice(0, 8)}\`, which the readers saw; not the same there: \`js/added.js\`.`,
      `  - \`js/added.js\` ${git(p.repo, 'rev-parse', `${tip}:js/added.js`).slice(0, 12)}`, 'not looked']) assert.ok(text.includes(part), `${part}\n--- is not in ---\n${text}`);
    await stops(p, /--leave names a new file/, ['--leave', block]);
    writeFileSync(join(p.repo, '.git/ktdash-tests'), `${seen} 3\n`); // the number of another commit than main's says nothing
    assert.equal((await publish(p, ['--leave', join(p.dir, 'second.md')])).code, 0);
    assert.match(readFileSync(join(p.dir, 'second.md'), 'utf8'), /\*\*Tests:\*\* 5; main's own number was not noted here\./);
    await stops(p, /may not name a file in the checkout/, ['--leave', join(p.repo, 'leave.md')]);
    await stops(p, /belongs to the rehearsal/, [...forReal(p), '--worktree', p.worktree, '--leave', join(p.dir, 'other.md')]);
  });

  test('a release notes the number of its tests for the next rehearsal', async () => {
    const p = await place();
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree]);
    assert.equal(readFileSync(join(p.repo, '.git/ktdash-tests'), 'utf8'), `${last(r).releaseCommit} 5\n`);
  });

  test('text that also stands in a book stops it before the tests, until somebody has judged it; without the books it says so', async () => {
    const p = await place();
    // Plays Planning/tools/booktext.mjs: every line with the word "quoted" is a run of as many words as the number beside it
    const tool = join(p.dir, 'booktext.mjs');
    writeFileSync(tool, `import fs from 'node:fs'; import path from 'node:path';
const files = fs.readdirSync(process.argv[2], { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
for (const f of files) fs.readFileSync(f, 'utf8').split('\\n').forEach((l, i) => { const m = l.match(/quoted (\\d+)/); if (m) console.log(f + ':' + (i + 1) + '  ' + m[1] + ' words  kt99/A book p7'); });
console.log('booktext: 1 runs of 8 words or more in 1 of ' + files.length + ' text files, longest 1');`);
    put(p.worktree, { 'js/old.js': 'var a = 1;\nshort quoted 11\nlong quoted 12\n', 'data/pack.json': 'quoted 99\n' });
    git(p.worktree, 'add', '-A', 'js', 'data');
    git(p.worktree, 'commit', '-qm', 'Words');
    assert.match((await publish(p)).out, /Book text: not looked \(.*booktext\.mjs is not there\)/);
    writeFileSync(p.log, '');
    const r = await stops(p, /js\/old\.js:3 \(12 words, kt99\/A book p7\)\. Look at each/, ['--booktext', tool]);
    assert.deepEqual(r.ran, []);
    assert.doesNotMatch(r.err, /pack\.json|old\.js:2/);
    const judged = await publish(p, ['--booktext', tool, '--judged-book-text', 'the editor: a set phrase']);
    assert.equal(judged.code, 0, judged.out + judged.err);
    assert.match(judged.out, /old\.js:3 .*; judged: the editor: a set phrase/);
    writeFileSync(tool, "console.error('booktext: NOT LOOKED, only 0 books found'); process.exit(2);");
    assert.match((await publish(p, ['--booktext', tool])).out, /Book text: not looked \(booktext: NOT LOOKED, only 0 books/);
  });

  test('compiled Python files in a worktree do not stop it, and anything beside them in that folder does', async () => {
    const p = await place();
    writeFileSync(join(p.repo, '.git/info/exclude'), '__pycache__/\n');
    put(p.worktree, { 'js/__pycache__/common.cpython-313.pyc': 'x' });
    const r = await publish(p, ['--worktree', p.worktree]);
    assert.equal(r.code, 0, r.out + r.err);
    put(p.worktree, { 'js/__pycache__/notes.txt': 'mine' });
    await stops(p, /would be lost with it: js\/__pycache__\//, ['--worktree', p.worktree]);
  });

  test('a branch with two merge bases does not stop it over files that main has', async () => {
    const p = await place();
    // Each side takes the other branch and today's main by merges of its own, in another order
    theirFile(p, 'img/new.txt', 10);
    put(p.repo, { 'js/mid.js': 'var m = 1;\n' });
    git(p.repo, 'add', 'js/mid.js');
    git(p.repo, 'commit', '-qm', 'Live meanwhile');
    git(p.worktree, 'merge', '-q', '--no-ff', '-m', 'main', 'main');
    git(p.worktree, 'merge', '-q', '--no-ff', '-m', 'Theirs here too', OTHER);
    git(p.repo, 'merge', '-q', '--no-ff', '-m', 'Theirs', OTHER);
    git(p.repo, 'push', '-q', 'origin', 'main');
    assert.equal(git(p.repo, 'merge-base', '--all', 'main', BRANCH).split('\n').length, 2);
    const r = await publish(p);
    assert.equal(r.code, 0, r.out + r.err);
  });

  test('a release that somebody else published meanwhile is never overwritten', async () => {
    // During the build, and in the last moment: after the trial push and before the real one
    for (const before of ['npm run build:site', 'git push origin']) {
      const p = await place();
      const origin = join(p.dir, 'origin.git');
      const theirs = git(origin, 'commit-tree', 'main^{tree}', '-p', 'main', '-m', 'Their release');
      const was = await picture(p);
      const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before, in: origin, git: [['update-ref', 'refs/heads/main', theirs]] }] });
      assert.equal(r.code, 1);
      assert.match(r.err, /push.* failed.*rejected.*Nothing was pushed\. .* is as it was/s);
      was.remotes[0]['refs/heads/main'] = theirs;
      assert.deepEqual(await picture(p), was);
    }
  });

  test('a push of which nobody knows whether it arrived is treated as sent', async () => {
    const p = await place();
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git push origin', write: { [join(p.dir, 'origin.git/HEAD')]: 'gone' } }] });
    assert.equal(r.code, 1);
    assert.match(r.err, /origin does not say whether it arrived.*was sent to origin, so nothing was taken back and the tag before-WP-90 was kept/s);
    assert.equal(git(p.repo, 'log', '-1', '--format=%s', 'main'), 'Rebuild the site for WP-90');
  });

  test('a backup that refuses after origin has taken the release stops it, and nothing is taken back or tidied', async () => {
    const p = await place();
    const hooks = join(p.dir, 'disk.git/hooks');
    put(hooks, { 'pre-receive': '#!/bin/sh\nexit 1\n' });
    if (process.platform !== 'win32') execFileSync('chmod', ['+x', join(hooks, 'pre-receive')]);
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree]);
    assert.equal(r.code, 1);
    assert.match(r.err, /git push failed.*was sent to origin, so nothing was taken back and the tag before-WP-90 was kept/s);
    assert.doesNotMatch(r.err, /othing was pushed/);
    assert.equal(git(join(p.dir, 'origin.git'), 'rev-parse', 'main'), git(p.repo, 'rev-parse', 'main'));
    assert.equal(git(p.repo, 'log', '-1', '--format=%s'), 'Rebuild the site for WP-90');
    assert.equal(git(p.repo, 'tag'), 'before-WP-90');
    assert.ok(existsSync(p.worktree) && git(p.repo, 'rev-parse', BRANCH));
  });

  test('another branch checked out, a merge under way, a branch with nothing new or with other packages to install: each stops it', async () => {
    const p = await place();
    git(p.repo, 'checkout', '-q', '--detach');
    assert.deepEqual((await stops(p, /is not on main/)).ran, []);
    git(p.repo, 'checkout', '-q', 'main');
    git(p.repo, 'merge', '-q', '--no-ff', '--no-commit', '-s', 'ours', BRANCH); // git status shows no file for this one
    assert.deepEqual((await stops(p, /merge, cherry-pick or revert is under way/)).ran, []);
    git(p.repo, 'merge', '--abort');
    assert.deepEqual((await stops(p, /holds nothing that main does not have/, ['--branch', OTHER, '--id', 'WP-91'])).ran, []);
    put(p.worktree, { 'kt-app/package-lock.json': '{}\n' });
    git(p.worktree, 'add', '-A');
    git(p.worktree, 'commit', '-qm', 'Another package to install');
    assert.deepEqual((await stops(p, /changes package-lock\.json/)).ran, []);
  });

  // ---- Somebody works in the checkout while the script runs ----

  const kept = (p: Place, r: Result, sentence: RegExp) => {
    assert.equal(r.code, 1);
    assert.match(r.err, sentence);
    assert.match(r.err, /Nothing was pushed\..*nothing was undone and the tag before-WP-90 was kept/s);
    assert.equal(git(p.repo, 'tag'), 'before-WP-90');
    assert.notEqual(git(p.repo, 'rev-parse', 'before-WP-90'), git(p.repo, 'rev-parse', 'main'));
    assert.equal(git(join(p.dir, 'origin.git'), 'rev-parse', 'main'), git(p.repo, 'rev-parse', 'before-WP-90'));
  };
  const theirCommit = [['commit', '-q', '--allow-empty', '-m', 'Their work']];

  test('a commit somebody makes on main meanwhile stays there', async () => {
    for (const [args, before] of [[false, 'npm test'], [true, 'npm test'], [true, 'git push --dry-run origin']] as const) {
      const p = await place();
      const r = await publish(p, args ? [...forReal(p), '--worktree', p.worktree] : [], {}, { events: [{ before, git: theirCommit }] });
      if (before === 'npm test') {
        kept(p, r, /Somebody committed on main .* while this ran: [0-9a-f]{7} "Their work"/);
        assert.equal(git(p.repo, 'log', '-2', '--format=%s', 'main'), 'Their work\nThe package, "in the user\'s terms" (WP-90)');
      } else { // after the last look at main: the release goes out without it
        assert.equal(git(join(p.dir, 'origin.git'), 'log', '-1', '--format=%s', 'main'), 'Rebuild the site for WP-90');
        assert.equal(git(p.repo, 'log', '-1', '--format=%s', 'main'), 'Their work');
      }
    }
  });

  test('a branch somebody checks out meanwhile is not moved, and nothing is committed on it', async () => {
    for (const args of [false, true]) {
      const p = await place();
      const r = await publish(p, args ? [...forReal(p), '--worktree', p.worktree] : [], {}, { events: [{ before: 'npm test', git: [['checkout', '-q', '-b', 'mine'], ...theirCommit] }] });
      kept(p, r, /Somebody checked out mine in/);
      assert.equal(git(p.repo, 'rev-parse', '--abbrev-ref', 'HEAD'), 'mine');
      assert.equal(git(p.repo, 'log', '-1', '--format=%s'), 'Their work');
    }
  });

  test('main moved, a revert under way, a commit in the last moment before the push: each is left as it is', async () => {
    const live = refs(join(template, 'repo/.git'))['refs/heads/main'];
    await Promise.all(([
      ['npm test', [['reset', '-q', '--soft', 'before-WP-90']], /Somebody moved main in/],
      ['npm test', [['update-ref', 'refs/heads/main', OTHER], ['commit', '-q', '--amend', '--allow-empty', '-m', 'Rewritten']], /Somebody moved main in/],
      ['npm test', [['update-ref', 'REVERT_HEAD', 'HEAD']], /Somebody started a merge, cherry-pick or revert in/],
      [`git rev-list --first-parent ${live}`, theirCommit, /main does not hold exactly.*Somebody committed on main .*"Their work"/],
    ] as const).map(async ([before, does, sentence]) => {
      const p = await place();
      const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before, git: does.map((g) => [...g]) }] });
      assert.equal(r.code, 1);
      assert.match(r.err, sentence);
      assert.match(r.err, /Nothing was pushed\..*nothing was undone and the tag before-WP-90 was kept/);
      assert.equal(git(p.repo, 'tag'), 'before-WP-90');
      assert.equal(refs(join(p.dir, 'origin.git'))['refs/heads/main'], live);
    }));
  });

  test('a file somebody stages in the moment of the rebuild commit is not published', async () => {
    const p = await place();
    const mine = join(p.repo, 'js/mine.js');
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git commit', write: { [mine]: 'mine\n' }, git: [['add', 'js/mine.js']] }] });
    assert.equal(r.code, 1);
    assert.match(r.err, /not clean after the commit: js\/mine\.js\. Nothing was pushed\. main is back at .*left alone.*js\/mine\.js/);
    assert.equal(readFileSync(mine, 'utf8'), 'mine\n');
    assert.equal(git(join(p.dir, 'origin.git'), 'rev-parse', 'main'), git(p.repo, 'rev-parse', 'main'));
  });

  test('a lock that another git holds for a moment is waited for; one that stays is named and the tag is kept', async () => {
    const p = await place();
    const lock = join(p.repo, '.git/index.lock');
    const events = [{ before: 'git reset --quiet', write: { [lock]: '' } }];
    await stops(p, /not the expected 6/, ['--expect-tests', '6'], {}, { events, gone: { file: lock, waits: 3 } });
    const r = await publish(p, ['--expect-tests', '6'], {}, { events });
    assert.equal(r.code, 1);
    assert.match(r.err, /could not be put back to [0-9a-f]{7} \(.*index\.lock.*the tag before-WP-90 was kept/s);
    assert.equal(git(p.repo, 'tag'), 'before-WP-90');
  });

  // ---- Ctrl+C: what the script does once it hears it. That the key arrives at all was tried by hand in a real console (README) ----

  test('Ctrl+C stops it at every moment before the push, and the checkout is put back', async () => {
    await Promise.all(['git fetch', 'git tag before', 'git merge', 'npm run check', 'npm run build:site', 'git add', 'git commit', 'git push --dry-run --porcelain disk', 'git push --dry-run origin'].map(async (before) => {
      const p = await place();
      const r = await stops(p, /^STOPPED\. Ctrl\+C was pressed\. /m, [...forReal(p), '--worktree', p.worktree], {},
        { events: [{ before, press: true }], ...(before === 'git fetch' && { online: { ask: ['ok'] } }) });
      assert.equal(r.out.includes('10. Pushed'), false);
    }));
  });

  test('Ctrl+C after the release was sent does not stop it halfway', async () => {
    const p = await place();
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git push origin', press: true }], online: { ask: ['ok'], list: ['both'], watch: ['ok'], site: ['new'] } });
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /Ctrl\+C came after the release was sent/);
    assert.equal(existsSync(p.worktree), false);
  });

  // ---- What the script's steps are built on ----

  test('the commands that take long can be reached by Ctrl+C, the real push cannot', async () => {
    const p = await place();
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree]);
    assert.equal(r.code, 0, r.out + r.err);
    const all: [string, boolean][] = readFileSync(`${p.log}.hidden`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    const hidden = (start: string) => all.filter(([command]) => command.startsWith(start)).map(([, h]) => h);
    for (const long of ['npm ', 'git fetch', 'git push --dry-run']) {
      assert.ok(hidden(long).length, `${long} was not run`);
      assert.deepEqual(hidden(long), hidden(long).map(() => false), long);
    }
    assert.deepEqual(hidden('git push origin'), [true]);
  });

  test('the reviewed commit is what is merged, also when the branch has moved on', async () => {
    const p = await place();
    const before = git(p.repo, 'rev-parse', 'main');
    const tip = git(p.repo, 'rev-parse', BRANCH);
    const later = git(p.repo, 'commit-tree', `${BRANCH}^{tree}`, '-p', BRANCH, '-m', 'later');
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git tag before', git: [['update-ref', `refs/heads/${BRANCH}`, later]] }] });
    assert.match(r.err, /^NOT TIDIED UP\. .*holds commits that main does not have/, r.out + r.err);
    const origin = join(p.dir, 'origin.git');
    assert.equal(git(origin, 'log', '-1', '--format=%P', 'main^'), `${before} ${tip}`);
  });

  test('a branch on a backup that moved in the moment of its removal is not deleted', async () => {
    const p = await place();
    const bare = join(p.dir, 'backup.git');
    const moved = git(bare, 'commit-tree', `${BRANCH}^{tree}`, '-p', BRANCH, '-m', 'moved');
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git ls-remote backup', in: bare, git: [['update-ref', `refs/heads/${BRANCH}`, moved]] }] });
    assert.match(r.err, /^NOT TIDIED UP\. /, r.out + r.err);
    assert.equal(git(bare, 'rev-parse', BRANCH), moved);
  });

  test('a backup whose other branch went another way after the trial push is not forced', async () => {
    const p = await place();
    const bare = join(p.dir, 'backup.git');
    const theirs = git(bare, 'commit-tree', 'main^{tree}', '-m', 'another way');
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git push origin', in: bare, git: [['update-ref', `refs/heads/${OTHER}`, theirs]] }] });
    assert.equal(git(bare, 'rev-parse', OTHER), theirs);
    assert.equal(r.code, 1);
    assert.match(r.err, /git push failed.*rejected.*was sent to origin/s);
  });

  /** A repository whose hook refuses every commit, so that the rebuild commit itself fails */
  async function refusingCommits(): Promise<Place> {
    const p = await place();
    const hook = join(p.repo, '.git/hooks/pre-commit');
    put(dirname(hook), { 'pre-commit': '#!/bin/sh\nexit 1\n' });
    if (process.platform !== 'win32') execFileSync('chmod', ['+x', hook]);
    return p;
  }

  test('a rebuild commit that fails puts CHANGELOG.md back too', async () => {
    const p = await refusingCommits();
    await stops(p, /^STOPPED\. Ctrl\+C was pressed\. /m, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git commit', press: true }] });
  });

  test('a CHANGELOG.md somebody wrote in that moment keeps their text, and is named', async () => {
    const p = await refusingCommits();
    const log = join(p.repo, 'CHANGELOG.md');
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git commit', press: true, write: { [log]: 'written by somebody else\n' } }] });
    assert.equal(r.code, 1);
    assert.equal(readFileSync(log, 'utf8'), 'written by somebody else\n');
    assert.match(r.err.trim().split('\n').at(-1)!, /Nothing was pushed\. .*left alone.*: CHANGELOG\.md\.$/);
  });

  // ---- The date of the changelog line. Git's clock is the stand-in's: by default 25 December 2026, half past midnight ----

  /** A new newest line in the changelog, live on origin as every release is */
  function newest(p: Place, line: string) {
    const log = join(p.repo, 'CHANGELOG.md');
    writeFileSync(log, readFileSync(log, 'utf8').replace('- **', `${line}\n- **`));
    git(p.repo, 'commit', '-qam', 'A newer line');
    git(p.repo, 'push', '-q', 'origin', 'main');
  }
  const dated = (r: Result, day: string) => {
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, new RegExp(`with this line in CHANGELOG\\.md:\\n {2}- \\*\\*${day}:\\*\\* A `));
  };

  test('the date is that of git\'s clock in the PC\'s own zone, whatever TZ says', async () => {
    const r = await publish(await place(), [], {}, { clock: { seconds: 1798167600 } }, { TZ: 'Etc/GMT+7' });
    dated(r, '24 December 2026');
  });

  test('a newest line of tomorrow gives its date to the new line, one of the day after stops it', async () => {
    const p = await place();
    newest(p, '- **26 December 2026:** Tomorrow.');
    dated(await publish(p), '26 December 2026');
    writeFileSync(p.log, ''); // what that rehearsal ran
    newest(p, '- **27 December 2026:** Too far.');
    for (const args of [[], ['--date', '2026-12-26']]) {
      assert.deepEqual((await stops(p, /more than one day after today \(2026-12-25\): "- \*\*27 December 2026:\*\* Too far\./, args)).ran, []);
    }
  });

  test('--date writes that day', async () => {
    dated(await publish(await place(), ['--date', '2026-12-20']), '20 December 2026');
  });

  test('a --date that is no day, is before the newest line or is too far ahead stops it', async () => {
    const p = await place();
    for (const day of ['2026-02-30', '2026-13-01', '25.12.2026']) {
      assert.deepEqual((await stops(p, /--date must be a day written YYYY-MM-DD/, ['--date', day])).ran, []);
    }
    assert.deepEqual((await stops(p, /--date 2026-04-30 is before the newest line of CHANGELOG\.md, of 2026-05-01/, ['--date', '2026-04-30'])).ran, []);
    assert.deepEqual((await stops(p, /--date 2026-12-27 is more than one day after today, 2026-12-25/, ['--date', '2026-12-27'])).ran, []);
  });

  test('a newest line whose date cannot be read stops it, also above one that can', async () => {
    const p = await place();
    for (const start of ['- **December 25 2026, x:**', '- **31 February 2026:**']) {
      newest(p, `${start} Odd.`);
      for (const args of [[], ['--date', '2026-12-25']]) {
        const r = await stops(p, /has no date that can be read/, args);
        assert.ok(r.err.includes(start), r.err);
        assert.deepEqual(r.ran, []);
      }
    }
  });

  test('with --offline a Ctrl+C after the release was sent is answered too', async () => {
    const p = await place();
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], {}, { events: [{ before: 'git push origin', press: true }] });
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /10\. Pushed .*\n\(Ctrl\+C came after the release was sent/);
  });

  // ---- GitHub and the live site, played by stand-ins ----

  const online = (p: Place, answers: Meanwhile['online']) => publish(p, [...forReal(p), '--worktree', p.worktree], {}, { online: { ask: ['ok'], list: ['both'], watch: ['ok'], view: ['error'], site: ['new'], ...answers } });
  const asked = (r: Result) => r.ran.filter((x) => x.includes(' '));

  test('a gh that is missing or not signed in stops it at the start', async () => {
    const p = await place();
    const r = await stops(p, /gh cannot read the runs of Stand-In\/site.*no network/, [...forReal(p), '--worktree', p.worktree], {}, { online: { ask: ['error'] } });
    assert.deepEqual(r.ran, ['ask error']);
  });

  test('the pages run is found by GitHub\'s real names, and by either field alone', async () => {
    for (const list of ['both', 'old names']) {
      const p = await place();
      const r = await online(p, { list: [list] });
      assert.equal(r.code, 0, `${list}: ${r.out}${r.err}`);
      assert.deepEqual(last(r).runs, { check: 11, pages: 12 });
      assert.match(r.out, /11\. GitHub: check \(11\) and pages \(12\) passed\n12\. The live site shows ktdash21-.*\n {4}live look: played\n13\. Removed/);
    }
  });

  test('a look at the live site that finds a fault is said loudly, and takes nothing back', async () => {
    const r = await online(await place(), { look: { status: 1, stdout: 'live look: the offline worker did not start (none)\n', stderr: '' } });
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /ATTENTION: live look: the offline worker did not start/);
  });

  test('a run that neither field names as expected is not taken for the pages run', async () => {
    const r = await online(await place(), { list: ['other names'] });
    assert.equal(r.code, 1);
    assert.match(r.err, /GitHub did not start both runs \("check" and "pages build and deployment"\)/);
  });

  test('a network fault while it waits for GitHub and the live site is not a failed release', async () => {
    const p = await place();
    const r = await online(p, { list: ['error', 'none', 'both'], watch: ['error', 'ok', 'error'], view: ['error', 'completed success'], site: ['error', 'old', 'new'] });
    assert.equal(r.code, 0, r.out + r.err);
    assert.deepEqual(last(r).runs, { check: 11, pages: 12 });
    assert.deepEqual(asked(r), ['ask ok', 'list error', 'list none', 'list both', 'watch error', 'view error', 'watch ok', 'watch error', 'view completed success', 'site error', 'site old', 'site new']);
  });

  test('when GitHub or the live site does not confirm the release it says what is known, and nothing is tidied', async () => {
    await Promise.all(([
      [{ list: ['error'] }, /For four minutes GitHub's list of runs could not be read \(no network\), so it is not known/],
      [{ list: ['none'] }, /GitHub did not start both runs/],
      [{ watch: ['error'], view: ['completed failure'] }, /The GitHub run "check" \(11\) did not pass: GitHub calls it "failure"/],
      [{ watch: ['error'], view: ['error'] }, /"check" \(11\) was not seen to end within twenty minutes \(GitHub could not be asked: no network\)\. It may still pass/],
      [{ watch: ['error'], view: ['in_progress'] }, /was not seen to end within twenty minutes \(GitHub calls it "in_progress"\)/],
      [{ site: ['old'] }, /After five minutes https:\/\/stand-in\.github\.io\/site\/sw\.js shows ktdash21-000000000000, not/],
    ] as const).map(async ([answers, sentence]) => {
      const p = await place();
      const r = await online(p, answers as unknown as Meanwhile['online']);
      assert.equal(r.code, 1);
      assert.match(r.err, sentence);
      assert.match(r.err, /was sent to origin, so nothing was taken back and the tag before-WP-90 was kept/);
      assert.equal(git(p.repo, 'tag'), 'before-WP-90');
      assert.ok(existsSync(p.worktree) && git(p.repo, 'rev-parse', BRANCH));
    }));
  });

  test('an answer of gh that is not what was asked for is asked again', async () => {
    const p = await place();
    const r = await online(p, { list: ['raw:<html>busy</html>', 'both'], watch: ['error'], view: ['raw:<html>busy</html>', 'completed success'] });
    assert.equal(r.code, 0, r.out + r.err);
    assert.deepEqual(last(r).runs, { check: 11, pages: 12 });
  });

  test('an answer of gh that stays unreadable ends in a sentence with its reason, never in a stack trace', async () => {
    const list = /For four minutes GitHub's list of runs could not be read \(the answer of gh was not a list of runs\), so it is not known/;
    const view = /"check" \(11\) was not seen to end within twenty minutes \(the answer of gh could not be read\)\. It may still pass/;
    await Promise.all(([
      ...['raw:<html>busy</html>', 'raw:', 'raw:null', 'raw:{}'].map((a) => [{ list: [a] }, list] as const),
      ...['raw:<html>busy</html>', 'raw:', 'raw:null', 'raw:{}', 'raw:{"status":"completed"}'].map((a) => [{ watch: ['error'], view: [a] }, view] as const),
    ]).map(async ([answers, sentence]) => {
      const p = await place();
      const r = await online(p, answers as unknown as Meanwhile['online']);
      assert.equal(r.code, 1);
      assert.match(r.err, sentence, JSON.stringify(answers));
      assert.doesNotMatch(r.err, /undefined|unexpected|\n +at /);
      assert.match(r.err, /was sent to origin, so nothing was taken back and the tag before-WP-90 was kept/);
    }));
  });

  test('--offline cannot publish to an address on the web', async () => {
    const p = await place();
    git(p.repo, 'remote', 'set-url', '--push', 'origin', 'https://example.invalid/x/y.git');
    assert.deepEqual((await stops(p, /throwaway repositories only/, [...forReal(p), '--worktree', p.worktree])).ran, []);
  });
});

// ---- The readers of the steps that need GitHub ----

const { cacheName, githubRepo, liveSw, otherNode, pickRuns, testCount } = await import(new URL('../tools/release/publish.mjs', import.meta.url).href);

test('publish script: the address of the live sw.js comes from the address of origin', () => {
  for (const url of ['https://github.com/Some-One/a-site.git', 'https://github.com/Some-One/a-site', 'git@github.com:Some-One/a-site.git']) {
    assert.equal(liveSw(githubRepo(url)), 'https://some-one.github.io/a-site/sw.js');
  }
  for (const url of ['../origin.git', 'H:/Backups/x.git', 'https://example.invalid/github.com/a/b']) assert.equal(githubRepo(url), null);
});

test('publish script: both runs of this very commit are needed', () => {
  const runs = [
    { workflowName: 'check', headSha: 'old', databaseId: 1 }, { workflowName: 'pages build and deployment', headSha: 'new', databaseId: 2 },
    { workflowName: 'check', headSha: 'new', databaseId: 3 },
  ];
  assert.deepEqual(pickRuns(runs, 'new'), { check: 3, pages: 2 });
  assert.equal(pickRuns(runs.slice(0, 2), 'new'), null);
});

test('publish script: it says when GitHub tests on another Node than this PC', () => {
  const yml = readFileSync(new URL('../../.github/workflows/check.yml', import.meta.url), 'utf8');
  const theirs = yml.match(/node-version: (\d+)\n/)![1]; // no number here: GitHub's Node was changed to something otherNode cannot read
  assert.equal(otherNode(yml, `${theirs}.1.0`), null);
  assert.match(otherNode(yml, `${Number(theirs) + 2}.1.0`), new RegExp(`on Node ${Number(theirs) + 2}\\.1\\.0, and GitHub's check runs Node ${theirs}: `));
  assert.equal(otherNode("  node-version: '26.x'\n", '26.15.1'), null);
  assert.match(otherNode('', '26.15.1'), /does not name/);
});

test('publish script: the test count is the last summary, with or without colours, and sw.js gives its cache name', () => {
  assert.equal(testCount('# tests 3\n\x1b[34mℹ tests 430\x1b[39m\nℹ pass 430\n'), 430);
  assert.equal(testCount('nothing of the kind'), null);
  assert.equal(cacheName(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'))?.length, 21);
  assert.equal(cacheName('404'), null);
});
