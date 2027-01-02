// What tools/release/publish.mjs looks at besides the tests (guards.mjs, live.mjs), and the hooks that keep a work branch whole (.githooks).
// The script as a whole is held by publish-script.test.ts.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { after, test } from 'node:test';

const g = await import(new URL('../tools/release/guards.mjs', import.meta.url).href);
const live = await import(new URL('../tools/release/live.mjs', import.meta.url).href);

test('a file is too large over 300,000 bytes, outside the published folders, and when main has none of nearly that size', () => {
  const at = (path: string, size: number, main = 0) => g.tooLarge([{ path, size }], () => main).length;
  assert.deepEqual([at('kt-app/x.json', 300_000), at('kt-app/x.json', 300_001)], [0, 1]);
  for (const path of ['app/assets/x.js', 'data/x.json', 'img/x.png', 'maps/x.png']) assert.equal(at(path, 9_000_000), 0, path);
  for (const path of ['kt-app/data/x.json', 'apple/x', 'x.json']) assert.equal(at(path, 9_000_000), 1, path);
  // A file that grows with every package is not held up each time; one that is suddenly another is
  assert.deepEqual([at('kt-app/x.ts', 364_871, 350_000), at('kt-app/x.ts', 364_871, 200_000)], [0, 1]);
});

test('the refused branches are read from the answer of git push --porcelain, each with its reason', () => {
  const answer = ['To ../disk.git', '=\trefs/heads/main:refs/heads/main\t[up to date]', '!\trefs/heads/wp/WP-1-a:refs/heads/wp/WP-1-a\t[rejected] (non-fast-forward)',
    '*\trefs/heads/wp/WP-2-b:refs/heads/wp/WP-2-b\t[new branch]', '!\trefs/heads/wp/WP-3-c:refs/heads/wp/WP-3-c\t[rejected] (fetch first)', 'Done'].join('\n');
  assert.deepEqual(g.refusedIn(answer), [{ branch: 'wp/WP-1-a', why: '[rejected] (non-fast-forward)' }, { branch: 'wp/WP-3-c', why: '[rejected] (fetch first)' }]);
  assert.deepEqual(g.refusedIn('Everything up-to-date\n'), []);
});

const TIP = '5fe883a5c0ffee00000000000000000000000000';
const file = (...sections: string[]) => `# WP-1\n\n## Report\n\n### Release check, 1 Jan 2027: \`publish\`\n\nat ${TIP}\n\n## Review\n\n${sections.join('\n\n')}\n`;
test('a verdict counts for a commit when its own section names that commit at its beginning', () => {
  const counts = (text: string) => { const v = g.verdicts(text, TIP); return [v.publish.length, v.against.length, v.other.length]; };
  // The forms of the real package files
  assert.deepEqual(counts(file('### Release check, 1 Jan 2027: `publish`\n\n**Verdict: publish.** Head `5fe883a5`, merged onto `aaadfcf3`.',
    '### Second look, 1 Jan 2027: `publish` (agrees)\n\nBy a third agent.\n\n#### Second look\n\nRead at 5fe883a.', '### Part b, the short look: `publish` at `5fe883a5` (Opus, 1 January 2027)\n\nNo must fix.')), [3, 0, 0]);
  assert.deepEqual(counts(file('### Release check, 1 Jan 2027: `fix first`\n\nHead `5fe883a5`.', '### Second look: `ask Lawrence`\n\n5fe883a5')), [0, 2, 0]);
  // Another commit, no commit, a commit named only further down, too few characters: not counted, and said
  assert.deepEqual(counts(file('### A: `publish`\n\nat `c2f4477`', '### B: `publish`\n\nat the head', `### C: \`publish\`\n\n${'word '.repeat(200)}5fe883a5`, '### D: `publish`\n\n5fe883',
    // Its heading names the commit it is about: the other one is only company
    '### Part a (`ebd64223`): `publish`\n\nTried together with `5fe883a5`.')), [0, 0, 5]);
  // No verdict in the heading: the editor's yes, and a verdict only in the running text
  assert.deepEqual(counts(file('### The editor, 1 January 2027: yes\n\n5fe883a5 `publish`', '#### Part b: `publish`\n\n5fe883a5')), [0, 0, 0]);
  assert.equal(g.verdicts('# WP-1\n\n## Report\n', TIP), null);
  assert.deepEqual(counts(`${file('### A: `publish`\n\n5fe883a5')}\n## Later\n\n### B: \`publish\`\n\n5fe883a5\n`.replaceAll('\n', '\r\n')), [1, 0, 0]);
});

test('the added lines of a diff keep their numbers, and two places are never read as one sentence', () => {
  const diff = ['diff --git a/js/a.js b/js/a.js', 'index 1..2 100644', '--- a/js/a.js', '+++ b/js/a.js', '@@ -1,0 +2,2 @@ here', '+one', '+++ b/two', '@@ -9 +12 @@', '-gone', '+three',
    'diff --git a/gone.txt b/gone.txt', '--- a/gone.txt', '+++ /dev/null', '@@ -1 +0,0 @@', '-away', 'diff --git a/p.png b/p.png', 'Binary files a/p.png and b/p.png differ', ''].join('\n');
  const added = g.addedLines(diff);
  assert.deepEqual(Object.keys(added), ['js/a.js']);
  const lines = added['js/a.js'].split('\n');
  assert.deepEqual([lines[1], lines[2], lines[11], lines.length], ['one', '++ b/two', 'three', 13]);
  assert.ok([0, 3, 10].every((i) => /^\w+$/.test(lines[i])), 'a word stands in every gap');
});

test('the runs in the answer of the book check are read with path, line and length', () => {
  const out = '../tmp/ktdash-added-x1/kt-app/a b.ts.txt:12  13 words  kt18/A book, 2nd p4\nC:\\t\\ktdash-added-x1\\js\\x.js.txt:3  11 words  kt21/B p1\nbooktext: 2 runs of 8 words or more in 2 of 2 text files, longest 13';
  assert.deepEqual(g.runsIn(out, 'ktdash-added-x1', 12), [{ path: 'kt-app/a b.ts', line: 12, words: 13, book: 'kt18/A book, 2nd p4' }]);
  assert.deepEqual(g.runsIn(out, 'ktdash-added-x1', 8).map((r: { path: string }) => r.path), ['kt-app/a b.ts', 'js/x.js']);
});

test('the look at the live site passes only when the worker runs, the network is really gone and every page shows something', () => {
  const pages = live.PAGES.map((page: string) => ({ page, title: 'T', text: 900 }));
  assert.equal(live.PAGES.length, 6);
  assert.equal(live.verdict({ worker: 'activated', cut: true, pages }).code, 0);
  assert.equal(live.verdict({ worker: null, cut: true, pages }).code, 1);
  assert.equal(live.verdict({ worker: 'activated', cut: false, pages }).code, 2);
  for (const bad of [pages.slice(1), pages.map((p: object, i: number) => (i ? p : { ...p, title: '' })), pages.map((p: object, i: number) => (i ? p : { ...p, text: 20 }))]) {
    const v = live.verdict({ worker: 'activated', cut: true, pages: bad });
    assert.equal(v.code, 1);
    assert.match(v.line, /did not open: index\.html$/);
  }
});

// ---- The hooks, in a repository of their own ----

const given = [process.env.KTDASH_SCRATCH, process.env.KTDASH_CHECK].find((f) => f && isAbsolute(f));
if (given) mkdirSync(given, { recursive: true });
const base = mkdtempSync(join(given ?? tmpdir(), 'hooks-'));
after(() => { try { rmSync(base, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* Windows holds a file: no red test */ } });
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && k !== 'KTDASH_REWRITE')), GIT_CEILING_DIRECTORIES: base, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(base, 'config') };

test('a work branch only grows: what takes a commit out of it is refused, everything else goes through', () => {
  writeFileSync(join(base, 'config'), '[user]\n\tname = Stand-in\n\temail = stand-in@example.invalid\n[init]\n\tdefaultBranch = main\n');
  const hooks = resolve(import.meta.dirname, '../../.githooks').replaceAll('\\', '/');
  for (const f of ['reference-transaction', 'pre-rebase']) assert.ok(existsSync(join(hooks, f)), f);
  const repo = join(base, 'repo');
  const git = (args: string[], more = {}, cwd = repo) => { const r = spawnSync('git', args, { cwd, env: { ...env, ...more }, encoding: 'utf8' }); return { code: r.status, err: r.stderr }; };
  const ok = (...args: string[]) => { const r = git(args); assert.equal(r.code, 0, `git ${args.join(' ')}: ${r.err}`); };
  const head = (ref = 'HEAD', cwd = repo) => execFileSync('git', ['rev-parse', ref], { cwd, env, encoding: 'utf8' }).trim();
  const commit = (text: string) => { writeFileSync(join(repo, 'f.txt'), text); ok('add', 'f.txt'); ok('commit', '-qm', text); };
  mkdirSync(repo);
  ok('init', '-q');
  ok('config', 'core.hooksPath', hooks);
  commit('1');
  ok('checkout', '-qb', 'wp/WP-1-x');
  commit('2');
  commit('3');
  const tip = head();
  for (const args of [['commit', '-q', '--amend', '-m', 'x'], ['commit', '-q', '--amend', '--no-verify', '-m', 'x'], ['reset', '-q', '--hard', 'HEAD~1'], ['reset', '-q', '--soft', 'HEAD~1'], ['update-ref', 'refs/heads/wp/WP-1-x', 'main']]) {
    const r = git(args);
    assert.notEqual(r.code, 0, args.join(' '));
    assert.match(r.err, /Refused: wp\/WP-1-x would lose commit/, args.join(' '));
    assert.equal(head(), tip, args.join(' '));
    ok('reset', '-q', '--hard', 'HEAD'); // to the commit it stands at: no commit goes, so this stays allowed
  }
  ok('checkout', '-q', 'main');
  writeFileSync(join(repo, 'g.txt'), 'main\n');
  ok('add', 'g.txt');
  ok('commit', '-qm', 'main goes on');
  ok('commit', '-q', '--amend', '-m', 'main may be amended by this hook');
  assert.match(git(['branch', '-f', 'wp/WP-1-x', 'main']).err, /Refused/);
  for (const args of [['rebase', 'main', 'wp/WP-1-x'], ['rebase', 'main']]) {
    assert.match(git(args).err, args.length === 3 ? /Refused: wp\/WP-1-x is a work branch: merge main into it/ : /^$|up to date/);
    assert.equal(head('wp/WP-1-x'), tip);
    assert.ok(!existsSync(join(repo, '.git/rebase-merge')), 'nothing is left half done');
  }
  ok('checkout', '-q', 'wp/WP-1-x');
  assert.match(git(['rebase', 'main']).err, /Refused: wp\/WP-1-x is a work branch/);
  for (const line of ['pull --rebase . main 2>&1 | head -2 >/dev/null', 'commit --amend --allow-empty -m x 2>&1 | true']) {
    git(['-c', `alias.shut=!git ${line}`, 'shut']);
    assert.equal(head('wp/WP-1-x'), tip, `git ${line}: refused also when nobody reads the answer`);
    assert.ok(!existsSync(join(repo, '.git/rebase-merge')) && head('HEAD') === tip, `git ${line}: nothing is left half done`);
  }
  ok('merge', '-q', '--no-edit', 'main');
  commit('4');
  // In a worktree, as builders have them
  ok('worktree', 'add', '-q', '-b', 'wp/WP-2-y', join(base, 'wt'));
  const inTree = (args: string[], more = {}) => git(args, more, join(base, 'wt'));
  assert.match(inTree(['commit', '-q', '--amend', '--allow-empty', '-m', 'x']).err, /Refused: wp\/WP-2-y/);
  assert.equal(inTree(['commit', '-q', '--amend', '--allow-empty', '-m', 'x'], { KTDASH_REWRITE: 'a store of book text in a commit' }).code, 0, 'a person with a reason may');
  ok('worktree', 'remove', join(base, 'wt'));
  ok('branch', '-D', 'wp/WP-2-y');
  assert.equal(readFileSync(join(repo, 'f.txt'), 'utf8'), '4');
});
