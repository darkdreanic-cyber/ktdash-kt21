// Publishes one checked work package: merge, check, build, check again, commit, push, wait for the live site, tidy up.
// Without --publish it is a rehearsal: everything up to the push, and then the checkout is put back as it was.
// It stops at the first thing that is not as expected. What it does and never does: README.md beside this file.
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const OPTIONS = {
  branch: { type: 'string' }, id: { type: 'string' }, commit: { type: 'string' }, 'merge-message': { type: 'string' },
  changelog: { type: 'string' }, 'release-name': { type: 'string' }, trailer: { type: 'string' }, worktree: { type: 'string' },
  'expect-tests': { type: 'string' }, 'expect-cache': { type: 'string' }, repo: { type: 'string' },
  publish: { type: 'boolean', default: false }, offline: { type: 'boolean', default: false },
};
const BACKUPS = ['backup', 'disk'];
/** The two GitHub runs of a push to main, by the names GitHub gives them */
const RUNS = { check: 'check', pages: 'pages build and deployment' };

/** Thrown to end the script: its message is the plain sentence the reader gets. */
class Stop extends Error {}
const stop = (sentence) => { throw new Stop(sentence); };
const short = (sha) => sha.slice(0, 7);
const wait = (seconds) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);

// ---- Small readers without side effects: tests/publish-script.test.ts imports them ----

/** owner and name of a GitHub address, or null */
export function githubRepo(url) {
  const m = url.match(/^(?:https:\/\/(?:[^@/]+@)?github\.com\/|(?:ssh:\/\/)?git@github\.com[:/])([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  return m && { owner: m[1], name: m[2] };
}
/** Where GitHub Pages serves sw.js of that repository */
export const liveSw = ({ owner, name }) => `https://${owner.toLowerCase()}.github.io/${name}/sw.js`;
/** The number of tests in the output of `node --test`, or null. The summary is the last thing it prints. */
export function testCount(output) {
  const all = [...output.replace(/\x1b\[[\d;]*m/g, '').matchAll(/^(?:ℹ|#) tests (\d+)\s*$/gm)];
  return all.length ? Number(all.at(-1)[1]) : null;
}
export const cacheName = (sw) => sw.match(/var CACHE = '([^']+)';/)?.[1] ?? null;
/** The ids of the two runs in the answer of `gh run list`, for this commit only: { check, pages }, or null while one is missing */
export function pickRuns(list, commit) {
  const id = (name) => list.find((r) => r.workflowName === name && r.headSha === commit)?.databaseId;
  const found = { check: id(RUNS.check), pages: id(RUNS.pages) };
  return found.check && found.pages ? found : null;
}
export function changelogLine(text, releaseName, date) {
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return `- **${day}${releaseName ? `, ${releaseName}` : ''}:** ${text}`;
}
/** The changelog with the line above its newest entry, or null when it has no entry to go above */
export function withLine(changelog, line) {
  const at = changelog.search(/^- \*\*/m);
  return at < 0 ? null : `${changelog.slice(0, at)}${line}\n${changelog.slice(at)}`;
}

// ---- The release ----

function release(argv) {
  const o = readOptions(argv);
  const repo = resolve(o.repo ?? join(import.meta.dirname, '../../..'));
  const app = join(repo, 'kt-app');
  const tag = `before-${o.id}`;

  // git must answer for this checkout only, never ask a question, and never open an editor
  const env = { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true' };
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE', 'GIT_PREFIX']) delete env[k];
  const run = (file, args, opts = {}) => {
    const r = spawnSync(file, args, { cwd: repo, env, encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true, ...opts });
    return { ok: r.status === 0, out: r.stdout ?? '', err: (r.stderr || r.error?.message || '').trim() };
  };
  const tryGit = (...args) => run('git', args);
  const git = (...args) => {
    const r = tryGit(...args);
    if (!r.ok) stop(`git ${args[0]} failed: ${r.err || r.out.trim() || 'no reason given'}.`);
    return r.out;
  };
  const line = (...args) => git(...args).trim();
  const names = (...args) => git(...args).split('\0').filter(Boolean);
  const commitOf = (ref) => { const r = tryGit('rev-parse', '--verify', '--quiet', `${ref}^{commit}`); return r.ok ? r.out.trim() : null; };
  /** Changed and new files, each as git's two letters, a space and the path. No renames, so one entry is one path. */
  const changes = (dir = repo) => names('-C', dir, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--ignore-submodules=none');
  const tags = () => line('tag', '--list', 'before-*').split('\n').filter(Boolean);

  /** Runs one of kt-app's commands. The command is always a fixed text of this file: it goes through a shell, as npm needs on Windows. */
  const inApp = (command) => {
    const r = run(command, [], { cwd: app, shell: true });
    const all = `${r.out}\n${r.err}`;
    if (!r.ok) {
      console.error(all.trim().split('\n').slice(-60).join('\n'));
      stop(`"${command}" failed; the end of what it printed is above.`);
    }
    return all;
  };
  const say = (text) => console.log(text);

  // What has happened so far: decides what a stop has to undo, and what it must leave alone
  const state = { before: null, tip: null, tagged: false, changelog: null, sent: false, release: null };

  try {
    // 1. Everything is as expected before anything is touched
    const { before, tip } = preflight();
    state.before = before; state.tip = tip;
    say(`1. ${repo} is clean, on main at ${short(before)}, the same as origin; ${o.branch} is at ${short(tip)}`);

    // 2.
    git('tag', tag, before);
    state.tagged = true;
    say(`2. Tag ${tag} at ${short(before)}`);

    // 3. The commit that was looked at is merged, not whatever the branch has become since
    const merged = tryGit('merge', '--no-ff', '--no-edit', '-m', o['merge-message'], tip);
    if (!merged.ok) stop(`${o.branch} does not merge into main: ${(merged.out.trim() || merged.err).replaceAll('\n', '; ')}.`);
    const merge = commitOf('HEAD');
    if (line('rev-list', '--parents', '-n', '1', 'HEAD') !== `${merge} ${before} ${tip}`) stop('The merge did not give one commit with main and the branch as its parents.');
    say(`3. Merged as ${short(merge)}`);

    // 4.
    const tests = countTests(inApp('npm run check'));
    say(`4. Type check passed, ${tests} tests passed`);

    // 5.
    inApp('npm run build:site');
    const again = countTests(inApp('npm test'));
    if (again !== tests) stop(`${tests} tests ran before the build and ${again} after it.`);
    const files = listed(inApp('npm run check:sw'));
    const links = Number(inApp('node scripts/check-links.ts').match(/links: (\d+) in /)?.[1] ?? stop('check-links.ts did not say how many links it looked at.'));
    say(`5. Built; the tests passed again; ${files} files in the offline list, ${links} links, none missing`);

    // 6.
    const cache = cacheName(readFileSync(join(repo, 'sw.js'), 'utf8')) ?? stop('sw.js holds no cache name.');
    if (o['expect-cache'] && cache !== o['expect-cache']) stop(`The build has the cache name ${cache}, not ${o['expect-cache']}: these are not the files that were reviewed.`);
    say(`6. Cache name ${cache}${o['expect-cache'] ? ', as expected' : ''}`);

    // 7. Safari before iOS 16.4 refuses a whole script that holds one
    for (const f of readdirSync(join(repo, 'app'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile())) {
      const found = readFileSync(join(f.parentPath, f.name), 'latin1').match(/\(\?<[=!]/);
      if (found) stop(`The built file ${f.name} holds a lookbehind, ${found[0]}: an iPhone before iOS 16.4 could not open the app.`);
    }
    say('7. No lookbehind in the built files');

    // 8.
    const built = changes();
    const stray = built.filter((c) => !isBuilt(c.slice(3)));
    if (stray.length) stop(`Files outside app/ and sw.js changed during the checks and the build: ${stray.map((c) => c.slice(3)).join(', ')}.`);
    say(`8. Only app/ and sw.js changed (${built.length} files)`);

    const entry = changelogLine(o.changelog, o['release-name'], new Date());
    const facts = { id: o.id, mode: o.publish ? 'publish' : 'rehearsal', mergeCommit: merge, releaseCommit: null, tests, cache, files, links, runs: null };

    if (!o.publish) {
      if (!withLine(readFileSync(join(repo, 'CHANGELOG.md'), 'utf8'), entry)) stop('CHANGELOG.md has no entry to put the new line above.');
      say(`\nWith --publish this would be committed as "Rebuild the site for ${o.id}":`);
      for (const c of [...built, ' M CHANGELOG.md']) say(`  ${c}`);
      say(`with this line in CHANGELOG.md:\n  ${entry}`);
      say(`and pushed: main to origin, then all branches to ${backups().join(' and ') || 'no other remote'}.\n`);
      const left = putBack();
      if (left) return ended(left);
      say(`Rehearsal passed. Nothing was pushed; ${repo} is as it was.`);
      return done(facts);
    }

    // 9.
    const path = join(repo, 'CHANGELOG.md');
    const text = withLine(readFileSync(path, 'utf8'), entry) ?? stop('CHANGELOG.md has no entry to put the new line above.');
    state.changelog = text;
    writeFileSync(path, text);
    git('add', '-A', '--', 'app', 'sw.js', 'CHANGELOG.md');
    git('commit', '-m', `Rebuild the site for ${o.id}`, '-m', o.trailer);
    const rebuilt = commitOf('HEAD');
    if (listed(inApp('npm run check:sw')) !== files) stop('The offline list changed between the build and the commit.');
    if (changes().length) stop(`The checkout is not clean after the commit: ${changes().map((c) => c.slice(3)).join(', ')}.`);
    if (line('rev-list', '--first-parent', `${before}..refs/heads/main`) !== `${rebuilt}\n${merge}`) stop('main does not hold exactly the merge and the rebuild on top of what was live.');
    say(`9. Committed as ${short(rebuilt)}`);

    // 10. Asked first with --dry-run, so that a remote that would refuse stops the release while nothing is out
    const out = `${rebuilt}:refs/heads/main`;
    git('push', '--dry-run', 'origin', out);
    for (const r of backups()) git('push', '--dry-run', r, '--all');
    state.release = rebuilt;
    state.sent = true;
    const pushed = tryGit('push', 'origin', out);
    if (!pushed.ok) {
      // Refused, or did only the answer get lost? Ask, don't guess.
      const now = tryGit('ls-remote', '--exit-code', 'origin', 'refs/heads/main');
      const there = now.ok ? now.out.split('\t')[0] : null;
      if (there && there !== rebuilt) state.sent = false;
      if (there !== rebuilt) stop(`The push to origin failed${there ? '' : ', and origin does not say whether it arrived'}: ${pushed.err}.`);
    }
    for (const r of backups()) git('push', r, '--all');
    say(`10. Pushed main to origin${backups().length ? `, all branches to ${backups().join(' and ')}` : ''}`);

    // 11 and 12.
    if (o.offline) say('11. and 12. Skipped (--offline): the GitHub runs and the live site were not looked at');
    else {
      const site = githubRepo(line('remote', 'get-url', 'origin'));
      facts.runs = waitForRuns(`${site.owner}/${site.name}`, rebuilt);
      say(`11. GitHub: check (${facts.runs.check}) and pages (${facts.runs.pages}) passed`);
      waitForSite(liveSw(site), cache, rebuilt);
      say(`12. The live site shows ${cache}`);
    }

    // 13.
    git('tag', '-d', tag);
    state.tagged = false;
    tidy();
    say(`13. Removed the tag, the branch ${o.branch}${o.worktree ? ` and its worktree ${o.worktree}` : ''}`);

    facts.releaseCommit = rebuilt;
    return done(facts);
  } catch (e) {
    const why = e instanceof Stop ? e.message : `Something unexpected went wrong: ${e?.stack ?? e}`;
    if (state.sent) {
      return ended(`${why} The release ${short(state.release)} was sent to origin, so nothing was taken back${state.tagged ? ` and the tag ${tag} was kept` : ''}: see "When it stops after the push" in the README.`);
    }
    if (!state.tagged) return ended(`${why} Nothing was changed and nothing was pushed.`);
    return ended(`${why} Nothing was pushed. ${putBack() ?? `${repo} is as it was.`}`);
  }

  // ---- The parts ----

  function done(facts) { console.log(JSON.stringify(facts)); return 0; }
  function ended(sentence) { console.error(`STOPPED. ${sentence}`); return 1; }
  function isBuilt(path) { return path === 'sw.js' || path.startsWith('app/'); }
  function backups() { const all = line('remote').split('\n'); return BACKUPS.filter((r) => all.includes(r)); }

  function countTests(output) {
    const n = testCount(output) ?? stop('The number of tests could not be read from the output of the tests.');
    if (o['expect-tests'] && n !== Number(o['expect-tests'])) stop(`${n} tests ran, not the expected ${o['expect-tests']}.`);
    return n;
  }
  function listed(output) {
    return Number(output.match(/(\d+) files in all/)?.[1] ?? stop('check:sw did not say how many files the offline list holds.'));
  }

  /** Looks, changes nothing (but what `git fetch` learns), and stops when anything is not as it should be. */
  function preflight() {
    // Without this git would answer for a repository further up
    if (!existsSync(join(repo, '.git')) || line('rev-parse', '--show-prefix')) stop(`${repo} is not the top folder of a git checkout.`);
    if (tryGit('symbolic-ref', '--quiet', 'HEAD').out.trim() !== 'refs/heads/main') stop(`${repo} is not on main.`);
    for (const f of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD']) if (commitOf(f)) stop(`A merge, cherry-pick or revert is under way in ${repo}.`);
    const open = changes();
    if (open.length) stop(`${repo} is not clean, and putting it back would lose that work: ${open.slice(0, 5).map((c) => c.slice(3)).join(', ')}${open.length > 5 ? ` and ${open.length - 5} more` : ''}.`);
    // git status keeps quiet about these two kinds, and putting the checkout back would lose them all the same
    const hidden = names('ls-files', '-v', '-z').filter((f) => !f.startsWith('H ')).map((f) => f.slice(2));
    if (hidden.length) stop(`git was told not to look at changes in ${hidden.slice(0, 5).join(', ')} (assume-unchanged or skip-worktree).`);
    const ignored = names('ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--', 'app');
    if (ignored.length) stop(`app/ holds files that git ignores and the build would delete: ${ignored.slice(0, 5).join(', ')}.`);
    if (tags().length) stop(`The tag ${tags().join(', ')} exists: another release is under way, or one was left unfinished.`);

    const before = commitOf('refs/heads/main');
    const web = ['origin', ...backups()].filter((r) => [[], ['--push']].some((w) => line('remote', 'get-url', '--all', ...w, r).split('\n').some((url) => !existsSync(resolve(repo, url)))));
    if (o.offline && o.publish && web.length) stop(`--offline with --publish is for throwaway repositories only, and here ${web.join(' and ')} is not a folder on this computer.`);
    if (o.offline && web.includes('origin')) say('(--offline: origin was not asked; main is compared with what this checkout last knew of it)');
    else git('fetch', '--no-tags', 'origin');
    if (o.publish && !o.offline && !githubRepo(line('remote', 'get-url', 'origin'))) stop('origin is not a GitHub address, so the live site cannot be found from it.');
    const theirs = commitOf('refs/remotes/origin/main') ?? stop('origin has no main.');
    if (theirs !== before) stop(`main is at ${short(before)} and origin/main at ${short(theirs)}: they must be the same.`);

    const tip = commitOf(`refs/heads/${o.branch}`) ?? stop(`There is no branch ${o.branch} here.`);
    if (o.commit && !tip.startsWith(o.commit.toLowerCase())) stop(`${o.branch} is at ${short(tip)}, not at the reviewed commit ${o.commit}.`);
    if (tryGit('merge-base', '--is-ancestor', tip, before).ok) stop(`${o.branch} holds nothing that main does not have.`);
    const added = names('diff', '--name-only', '-z', '--no-renames', '--diff-filter=A', `${before}...${tip}`);
    // The checkout is clean, so a file already there is one git ignores: the merge would overwrite it without a word
    const inTheWay = added.filter((f) => existsSync(join(repo, f)));
    if (inTheWay.length) stop(`The branch brings files that are already in ${repo} and not in git, and the merge would overwrite them: ${inTheWay.slice(0, 5).join(', ')}.`);
    if (names('diff', '--name-only', '-z', `${before}...${tip}`, '--', 'kt-app/package-lock.json').length) stop('The branch changes package-lock.json, and this script does not install packages: publish it by hand.');
    checkWorktree();
    return { before, tip };
  }

  function worktrees() {
    return git('worktree', 'list', '--porcelain', '-z').split('\0\0').filter(Boolean).map((block) => {
      const lines = block.split('\0');
      return { path: lines[0].slice('worktree '.length), branch: lines.find((l) => l.startsWith('branch '))?.slice('branch '.length) };
    });
  }
  /** Can the one named worktree go, with nothing in it that is only there? */
  function checkWorktree() {
    const holder = worktrees().find((w) => w.branch === `refs/heads/${o.branch}`);
    if (!o.worktree) {
      if (holder && o.publish) stop(`${o.branch} is checked out in ${holder.path}: name it with --worktree, or the branch cannot be deleted.`);
      return;
    }
    const same = (a, b) => existsSync(a) && existsSync(b) && realpathSync.native(a) === realpathSync.native(b);
    if (!holder || !same(holder.path, resolve(o.worktree))) stop(`${o.worktree} is not the worktree of ${o.branch}.`);
    const open = changes(o.worktree);
    if (open.length) stop(`The worktree ${o.worktree} holds work that is not committed: ${open.slice(0, 5).map((c) => c.slice(3)).join(', ')}.`);
    const ignored = names('-C', resolve(o.worktree), 'ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory');
    const own = ignored.filter((f) => !/(^|\/)(node_modules|dist)\/?$|\.tsbuildinfo$|(^|\/)\.DS_Store$/.test(f));
    if (own.length) stop(`The worktree ${o.worktree} holds files that git ignores and that would be lost with it: ${own.slice(0, 5).join(', ')}.`);
    const linked = ignored.filter((f) => lstatSync(join(o.worktree, f.replace(/\/$/, ''))).isSymbolicLink());
    if (linked.length) stop(`${linked.join(', ')} in the worktree ${o.worktree} is a link to another folder: remove the link by hand first.`);
  }

  /**
   * Undoes the script's own steps and nothing else. Returns null when the checkout is exactly as it was, or a sentence saying what is
   * not. It never uses `git reset --hard`: --keep does the same to a clean checkout and refuses to write over a file somebody changed meanwhile.
   */
  function putBack() {
    if (commitOf('MERGE_HEAD') === state.tip) tryGit('merge', '--abort');
    tryGit('reset', '--quiet');
    tryGit('checkout', '--quiet', 'HEAD', '--', 'app', 'sw.js');
    const log = join(repo, 'CHANGELOG.md');
    if (state.changelog !== null && existsSync(log) && readFileSync(log, 'utf8') === state.changelog) tryGit('checkout', '--quiet', 'HEAD', '--', 'CHANGELOG.md');
    tryGit('clean', '--quiet', '-f', '-d', '--', 'app/assets');
    const back = tryGit('reset', '--quiet', '--keep', state.before);
    const left = changes().map((c) => c.slice(3));
    if (commitOf('refs/heads/main') !== state.before) return `main could not be put back to ${short(state.before)} (${back.err}): do it by hand from the tag ${tag}.`;
    tryGit('tag', '-d', tag);
    state.tagged = false;
    return left.length ? `main is back at ${short(state.before)}, but these files are changed and were left alone, as they may be somebody's work: ${left.join(', ')}.` : null;
  }

  function waitForRuns(repository, commit) {
    let runs = null;
    for (let i = 0; i < 24 && !runs; i++) {
      if (i) wait(10);
      const r = run('gh', ['run', 'list', '--repo', repository, '--commit', commit, '--limit', '20', '--json', 'databaseId,workflowName,headSha']);
      if (!r.ok) stop(`GitHub's list of runs could not be read: ${r.err}.`);
      runs = pickRuns(JSON.parse(r.out), commit);
    }
    if (!runs) stop(`GitHub did not start both runs ("${RUNS.check}" and "${RUNS.pages}") for ${short(commit)} within four minutes.`);
    for (const [name, id] of Object.entries(runs)) {
      const r = run('gh', ['run', 'watch', String(id), '--repo', repository, '--exit-status', '--interval', '10'], { timeout: 20 * 60 * 1000 });
      if (!r.ok) stop(`The GitHub run "${RUNS[name]}" (${id}) failed or did not finish in twenty minutes.`);
    }
    return runs;
  }

  function waitForSite(url, cache, commit) {
    let seen = null;
    const end = Date.now() + 5 * 60 * 1000;
    for (let i = 0; ; i++) {
      // A new address each time: GitHub's servers keep an answer for ten minutes
      const r = run('curl', ['--silent', '--show-error', '--fail', '--location', '--max-time', '20', `${url}?${short(commit)}-${i}`]);
      seen = r.ok ? cacheName(r.out) : null;
      if (seen === cache) return;
      if (Date.now() + 10_000 > end) break;
      wait(10);
    }
    stop(`After five minutes ${url} shows ${seen ?? 'no cache name'}, not ${cache}.`);
  }

  /** The one worktree and the one branch named on the command line, only when main holds the branch. */
  function tidy() {
    const inMain = git('branch', '--merged', 'main', '--format=%(refname)').split('\n').includes(`refs/heads/${o.branch}`);
    if (!inMain) stop(`${o.branch} holds commits that main does not have, so neither it nor its worktree was deleted.`);
    checkWorktree();
    // Without --force: git itself refuses when something in it is not committed
    if (o.worktree) git('worktree', 'remove', resolve(o.worktree));
    const tip = commitOf(`refs/heads/${o.branch}`);
    git('branch', '-d', o.branch);
    for (const r of backups()) {
      // The lease: only while the copy there is the commit that main holds
      if (line('ls-remote', r, `refs/heads/${o.branch}`)) git('push', `--force-with-lease=refs/heads/${o.branch}:${tip}`, r, `:refs/heads/${o.branch}`);
    }
  }
}

function readOptions(argv) {
  let o;
  try { o = parseArgs({ args: argv, options: OPTIONS, strict: true, allowPositionals: false }).values; } catch (e) { stop(`${e.message}.`); }
  const needed = ['branch', 'id', 'merge-message', 'changelog', ...(o.publish ? ['commit', 'trailer'] : [])];
  const missing = needed.filter((k) => !o[k]?.trim());
  if (missing.length) stop(`Missing: ${missing.map((k) => `--${k}`).join(', ')}.`);
  for (const k of Object.keys(OPTIONS)) {
    if (typeof o[k] === 'string' && (/[\r\n]/.test(o[k]) || !o[k].trim())) stop(`--${k} must be one line of text.`);
  }
  const shape = (k, pattern, what) => { if (o[k] !== undefined && !pattern.test(o[k])) stop(`--${k} must be ${what}, not "${o[k]}".`); };
  shape('id', /^WP-\d+[a-z]?$/, 'the id of one package, such as WP-44');
  shape('branch', /^wp\/[\w.-]+$/, 'the branch of a package, such as wp/WP-44-publish-script');
  if (!o.branch.startsWith(`wp/${o.id}-`)) stop(`${o.branch} is not a branch of ${o.id}.`);
  shape('commit', /^[0-9a-f]{7,40}$/i, 'the reviewed commit, at least seven of its characters');
  shape('expect-tests', /^[1-9]\d*$/, 'a number');
  shape('expect-cache', /^ktdash21-[0-9a-f]{12}$/, 'a cache name, such as ktdash21-0123456789ab');
  shape('trailer', /^[A-Za-z-]+: \S.*$/, 'a line such as "Co-Authored-By: Name <address>"');
  return o;
}

// Only when run as a script, not when the test imports the readers above
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  // Ctrl+C ends the command that is running, which counts as a failed step: the checkout is still put back
  process.on('SIGINT', () => {});
  try { process.exitCode = release(process.argv.slice(2)); } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.error(`STOPPED. ${e.message} Nothing was changed and nothing was pushed.`);
    process.exitCode = 1;
  }
}
