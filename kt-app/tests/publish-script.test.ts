// tools/release/publish.mjs pushes to the live site, so every way it must stop is tried here, on throwaway repositories only.
// Each case gets a copy of a small stand-in for this repository, with folders beside it as its remotes: no network, no browser.
// They are made in KTDASH_SCRATCH, or in the wt/_scratch folder beside the main checkout, or, on another machine, in the system's own.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, describe, test } from 'node:test';

const SCRIPT = resolve(import.meta.dirname, '../tools/release/publish.mjs');
const ID = 'WP-90';
const BRANCH = 'wp/WP-90-stand-in';
const OTHER = 'wp/WP-91-somebody-else';

// ---- Where, and with a git that knows nothing of this computer's settings or of the repository around it ----

const wt = resolve(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: import.meta.dirname, encoding: 'utf8' }).trim(), '../../wt');
const scratch = process.env.KTDASH_SCRATCH ?? (existsSync(wt) ? join(wt, '_scratch/wp44') : tmpdir());
mkdirSync(scratch, { recursive: true });
const base = mkdtempSync(join(scratch, 'publish-'));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

writeFileSync(join(base, 'gitconfig'), [
  '[user]', '\tname = Stand-in', '\temail = stand-in@example.invalid', '[core]', '\tautocrlf = false', '[init]', '\tdefaultBranch = main', '',
].join('\n'));
const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && k !== 'NODE_TEST_CONTEXT' && k !== 'FORCE_COLOR'));
const env = { ...clean, GIT_CONFIG_GLOBAL: join(base, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_CEILING_DIRECTORIES: base };

const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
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
  writeFileSync('../app/assets/index-' + hash(source) + '.js', ask.lookbehind ? 'a = /(?<=b)c/;\n' : 'a = 1;\n');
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
  '.gitignore': 'node_modules/\nkt-app/public/data/\n',
  'CHANGELOG.md': '# Changelog\n\nNewest first.\n\n- **1 May 2026, second release:** Two.\n- **1 May 2026:** One.\n',
  'js/old.js': 'var a = 1;\n',
  'kt-app/src/main.txt': 'one\n',
  'kt-app/fake.mjs': FAKE,
  'kt-app/scripts/check-links.ts': "console.log('✔ links: 7 in 2 pages and 3 files in sw.js, none missing');\n",
  'kt-app/package.json': `${JSON.stringify({
    name: 'stand-in', private: true, type: 'module',
    scripts: { check: 'node fake.mjs check', test: 'node fake.mjs test', 'build:site': 'node fake.mjs build', 'check:sw': 'node fake.mjs sw' },
  }, null, 2)}\n`,
};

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

interface Place { dir: string; repo: string; log: string; worktree: string }
let made = 0;
/** A copy of the stand-in, with the branch and another branch each in a worktree, as builders have them */
function place(): Place {
  const dir = join(base, `case ${++made}`);
  cpSync(template, dir, { recursive: true });
  const p = { dir, repo: join(dir, 'repo'), log: join(dir, 'log.txt'), worktree: join(dir, 'wt-90') };
  writeFileSync(p.log, '');
  git(p.repo, 'worktree', 'add', '-q', p.worktree, BRANCH);
  git(p.repo, 'worktree', 'add', '-q', join(dir, 'wt-91'), OTHER);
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
function picture(p: Place) {
  const files: Record<string, string> = {};
  for (const f of readdirSync(p.repo, { recursive: true, withFileTypes: true })) {
    const path = join(f.parentPath, f.name).slice(p.repo.length + 1).replaceAll('\\', '/');
    if (f.isFile() && !path.startsWith('.git/')) files[path] = createHash('sha256').update(readFileSync(join(p.repo, path))).digest('hex');
  }
  return {
    status: git(p.repo, 'status', '--porcelain=v2', '--branch', '--ignored', '--untracked-files=all'), // with the branch and commit checked out
    merging: existsSync(join(p.repo, '.git/MERGE_HEAD')),
    refs: refs(join(p.repo, '.git')), worktrees: readdirSync(join(p.repo, '.git/worktrees')),
    remotes: ['origin', 'backup', 'disk'].map((r) => refs(join(p.dir, `${r}.git`))),
    files,
  };
}

interface Result { code: number | null; out: string; err: string; ran: string[] }
const ARGS = ['--branch', BRANCH, '--id', ID, '--merge-message', 'The package, "in the user\'s terms" (WP-90)', '--changelog', 'A $new & <better> thing.', '--offline'];
function publish(p: Place, args: string[] = [], ask: Record<string, unknown> = {}): Promise<Result> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [SCRIPT, '--repo', p.repo, ...ARGS, ...args], { cwd: p.dir, env: { ...env, FAKE: JSON.stringify(ask), FAKE_LOG: p.log } });
    let out = '', err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', fail);
    child.on('close', (code) => done({ code, out, err, ran: readFileSync(p.log, 'utf8').split('\n').filter(Boolean) }));
  });
}
const forReal = (p: Place) => ['--publish', '--commit', git(p.repo, 'rev-parse', BRANCH), '--trailer', 'Co-Authored-By: A Model <model@example.invalid>', '--release-name', 'third release'];
const last = (r: Result) => JSON.parse(r.out.trim().split('\n').at(-1)!);

/** It stops with this sentence, and nothing anywhere is different from before */
async function stops(p: Place, sentence: RegExp, args: string[] = [], ask: Record<string, unknown> = {}): Promise<Result> {
  const before = picture(p);
  const r = await publish(p, args, ask);
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.err, sentence);
  assert.match(r.err, /othing was pushed/);
  assert.deepEqual(picture(p), before);
  return r;
}

describe('the publish script', { concurrency: 6 }, () => {
  test('a clean rehearsal runs to the end and leaves the checkout exactly as before', async () => {
    const p = place();
    put(p.repo, { 'kt-app/node_modules/y.js': 'kept', 'kt-app/public/data/mine.json': 'kept' });
    const before = picture(p);
    const r = await publish(p, ['--expect-tests', '5', '--worktree', p.worktree]);
    assert.equal(r.code, 0, r.out + r.err);
    assert.deepEqual(picture(p), before);
    assert.deepEqual(r.ran, ['check', 'build', 'test', 'sw']);
    const facts = last(r);
    assert.match(facts.mergeCommit, /^[0-9a-f]{40}$/);
    assert.match(facts.cache, /^ktdash21-[0-9a-f]{12}$/);
    assert.deepEqual({ ...facts, mergeCommit: '', cache: '' }, { id: ID, mode: 'rehearsal', mergeCommit: '', releaseCommit: null, tests: 5, cache: '', files: 3, links: 7, runs: null });
  });

  test('a dirty checkout stops it, whatever kind of work is open there', async () => {
    const p = place();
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
    const p = place();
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
    const p = place();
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
    const p = place();
    git(p.repo, 'tag', 'before-WP-89');
    assert.deepEqual((await stops(p, /before-WP-89 exists/)).ran, []);
  });

  test('a branch that is not at the reviewed commit stops it, and publishing without naming one does too', async () => {
    const p = place();
    const main = git(p.repo, 'rev-parse', 'main');
    assert.deepEqual((await stops(p, /not at the reviewed commit/, ['--commit', main])).ran, []);
    await stops(p, /Missing: --commit, --trailer/, ['--publish']);
    await stops(p, /--commit must be the reviewed commit/, ['--commit', BRANCH]);
    await stops(p, /name it with --worktree/, forReal(p));
  });

  test('a merge conflict stops it and leaves no half merge', async () => {
    const p = place();
    put(p.repo, { 'kt-app/src/main.txt': 'three\n' });
    git(p.repo, 'commit', '-qam', 'Another package');
    git(p.repo, 'push', '-q', 'origin', 'main');
    const r = await stops(p, /does not merge into main.*main\.txt/);
    assert.deepEqual(r.ran, []);
    assert.equal(picture(p).merging, false);
  });

  test('failing tests stop it before anything is built', async () => {
    assert.deepEqual((await stops(place(), /"npm run check" failed/, [], { failTests: true })).ran, ['check']);
  });

  test('another number of tests than expected stops it before anything is built', async () => {
    assert.deepEqual((await stops(place(), /5 tests ran, not the expected 6/, ['--expect-tests', '6'])).ran, ['check']);
  });

  test('another cache name than the reviewers saw stops it', async () => {
    await stops(place(), /not ktdash21-0123456789ab: these are not the files that were reviewed/, ['--expect-cache', 'ktdash21-0123456789ab']);
  });

  test('a lookbehind in the built files stops it', async () => {
    await stops(place(), /holds a lookbehind/, [], { lookbehind: true });
  });

  test('a file changed outside app/ and sw.js stops it, and is left for somebody to look at', async () => {
    const p = place();
    const before = picture(p);
    for (const [ask, file, text] of [[{ stray: true }, 'js/old.js', 'changed by the build\n'], [{ edit: true }, 'js/new.js', 'somebody is writing this\n']] as const) {
      const r = await publish(p, [], ask);
      assert.equal(r.code, 1);
      assert.match(r.err, new RegExp(`outside app/ and sw\\.js changed.*${file}.*Nothing was pushed.*left alone.*${file}`));
      assert.equal(readFileSync(join(p.repo, file), 'utf8'), text);
      if (file === 'js/old.js') git(p.repo, 'checkout', '--', file); else rmSync(join(p.repo, file));
      assert.deepEqual(picture(p), before);
    }
  });

  test('--publish pushes exactly one merge and one rebuild, with the changelog line on top', async () => {
    const p = place();
    const before = git(p.repo, 'rev-parse', 'main');
    const tip = git(p.repo, 'rev-parse', BRANCH);
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree]);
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
      /^# Changelog\n\nNewest first\.\n\n- \*\*\d{1,2} [A-Z][a-z]+ \d{4}, third release:\*\* A \$new & <better> thing\.\n- \*\*1 May 2026, second release:\*\* Two\.\n- \*\*1 May 2026:\*\* One\.\n$/);
    assert.equal(git(p.repo, 'status', '--porcelain'), '');
    assert.match(r.out, /Skipped \(--offline\)/);
  });

  test('--publish removes the named worktree and branch and nothing else', async () => {
    const p = place();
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
    const p = place();
    const args = [...forReal(p), '--worktree', p.worktree];
    put(p.worktree, { 'notes.txt': 'mine' });
    assert.deepEqual((await stops(p, /not committed: notes\.txt/, args)).ran, []);
    rmSync(join(p.worktree, 'notes.txt'));
    put(p.worktree, { 'kt-app/public/data/pack.json': 'mine' });
    await stops(p, /would be lost with it: kt-app\/public/, args);
    await stops(p, /is not the worktree of/, [...forReal(p), '--worktree', join(p.dir, 'wt-91')]);
    assert.ok(existsSync(join(p.worktree, 'kt-app/public/data/pack.json')));
  });

  test('a branch that is not merged is never deleted', async () => {
    const p = place();
    const r = await publish(p, [...forReal(p), '--worktree', p.worktree], { moveBranch: BRANCH });
    assert.equal(r.code, 1);
    assert.match(r.err, /holds commits that main does not have, so neither it nor its worktree was deleted.*was sent to origin/);
    const tip = git(p.repo, 'rev-parse', BRANCH);
    assert.equal(git(p.repo, 'log', '-1', '--format=%s', tip), 'later');
    for (const remote of ['backup', 'disk']) assert.equal(git(join(p.dir, `${remote}.git`), 'rev-parse', BRANCH), tip);
    assert.ok(existsSync(join(p.worktree, 'kt-app/src/main.txt')));
  });

  test('a push that origin refuses changes nothing anywhere', async () => {
    const p = place();
    const hook = join(p.dir, 'origin.git/hooks/pre-receive');
    put(dirname(hook), { 'pre-receive': '#!/bin/sh\necho no >&2\nexit 1\n' });
    if (process.platform !== 'win32') execFileSync('chmod', ['+x', hook]);
    const r = await stops(p, /The push to origin failed/, [...forReal(p), '--worktree', p.worktree]);
    assert.deepEqual(r.ran, ['check', 'build', 'test', 'sw', 'sw']); // it did get as far as the push
  });

  test('a backup that refuses after origin has taken the release stops it, and nothing is taken back or tidied', async () => {
    const p = place();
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
    const p = place();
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

  test('--offline cannot publish to an address on the web', async () => {
    const p = place();
    git(p.repo, 'remote', 'set-url', '--push', 'origin', 'https://example.invalid/x/y.git');
    assert.deepEqual((await stops(p, /throwaway repositories only/, [...forReal(p), '--worktree', p.worktree])).ran, []);
  });
});

// ---- The readers of the steps that need GitHub: the steps themselves run for the first time at a real release ----

const { cacheName, githubRepo, liveSw, pickRuns, testCount } = await import(new URL('../tools/release/publish.mjs', import.meta.url).href);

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

test('publish script: the test count is the last summary, with or without colours, and sw.js gives its cache name', () => {
  assert.equal(testCount('# tests 3\n\x1b[34mℹ tests 430\x1b[39m\nℹ pass 430\n'), 430);
  assert.equal(testCount('nothing of the kind'), null);
  assert.equal(cacheName(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'))?.length, 21);
  assert.equal(cacheName('404'), null);
});
