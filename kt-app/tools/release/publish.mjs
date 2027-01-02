// Publishes one checked work package: merge, check, build, check again, commit, push, wait for the live site, tidy up.
// Without --publish it is a rehearsal: everything up to the push, and then the checkout is put back as it was.
// It stops at the first thing that is not as expected. What it does and never does: README.md beside this file.
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { addedLines, leaveBlock, refusedIn, runsIn, tooLarge, verdicts } from './guards.mjs';

const OPTIONS = {
  branch: { type: 'string' }, id: { type: 'string' }, commit: { type: 'string' }, 'merge-message': { type: 'string' },
  changelog: { type: 'string' }, 'release-name': { type: 'string' }, trailer: { type: 'string' }, worktree: { type: 'string' },
  'expect-main': { type: 'string' }, 'expect-tests': { type: 'string' }, 'expect-cache': { type: 'string' }, repo: { type: 'string' },
  package: { type: 'string' }, 'judged-verdicts': { type: 'string' }, 'judged-large': { type: 'string' }, 'judged-book-text': { type: 'string' },
  booktext: { type: 'string' }, leave: { type: 'string' }, seen: { type: 'string' },
  publish: { type: 'boolean', default: false }, offline: { type: 'boolean', default: false }, date: { type: 'string' },
};
const BACKUPS = ['backup', 'disk'];
/** A run of this many words that also stands in a book stops a release until somebody has judged it */
const BOOK_WORDS = 12;
/** The two GitHub runs of a push to main, by the names GitHub gives them */
const RUNS = { check: 'check', pages: 'pages build and deployment' };

/** Thrown to end the script: its message is the plain sentence the reader gets. */
class Stop extends Error {}
const stop = (sentence) => { throw new Stop(sentence); };
const short = (sha) => sha.slice(0, 7);
/** Set by Ctrl+C. The commands run one after another without a pause, so the key is only heard where look() makes one. */
let pressed = false;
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
/** A sentence when this PC's Node is not of the major version that GitHub's check.yml names, or null. It stops nothing (WP-104). */
export function otherNode(workflow, own) {
  const theirs = workflow.match(/^\s*node-version: *['"]?(\d+)/m)?.[1];
  if (theirs === own.split('.')[0]) return null;
  return `These tests ran on Node ${own}, and GitHub's check runs ${theirs ? `Node ${theirs}` : 'one that check.yml does not name'}: a test can pass here and fail there.`;
}
/**
 * Of the files that git ignores in a worktree (as `git ls-files --directory` names them), those that would be lost with it. Not counted:
 * what npm, the build and the Mac make again, and the one note the design plugin's hook leaves, .impeccable/hook.cache.json. Git names a
 * folder that holds nothing but ignored files as well as the files in it; its line counts only when it stands alone, without its files (WP-107).
 * A __pycache__ goes when `inside(folder)`, the names in it, are compiled Python files and nothing else (WP-167).
 */
export const lostWith = (ignored, inside = () => ['?']) => ignored.filter((f) => !(/(^|\/)__pycache__\/$/.test(f) && inside(f).every((n) => n.endsWith('.pyc')))
  && !/(^|\/)(node_modules|dist)\/?$|\.tsbuildinfo$|(^|\/)\.DS_Store$|^\.impeccable\/hook\.cache\.json$/.test(f)
  && !(f === '.impeccable/' && ignored.some((g) => g !== f && g.startsWith(f))));
export const cacheName = (sw) => sw.match(/var CACHE = '([^']+)';/)?.[1] ?? null;
/**
 * The ids of the two runs in the answer of `gh run list`, for this commit only: { check, pages }, or null while one is missing.
 * For the pages run GitHub's workflowName is "pages-build-deployment" and its name "pages build and deployment", so either field counts.
 */
export function pickRuns(list, commit) {
  const id = (name) => list.find((r) => (r?.workflowName === name || r?.name === name) && r.headSha === commit)?.databaseId;
  const found = { check: id(RUNS.check), pages: id(RUNS.pages) };
  return found.check && found.pages ? found : null;
}
// A day is a Date at midnight UTC, and is always read and written in UTC: Node does not know this PC's time zone
const longDay = (date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const isoDay = (date) => date.toISOString().slice(0, 10);
export function changelogLine(text, releaseName, date) {
  const day = longDay(date);
  return `- **${day}${releaseName ? `, ${releaseName}` : ''}:** ${text}`;
}
/** The changelog with the line above its newest entry, or null when it has no entry to go above */
export function withLine(changelog, line) {
  const at = changelog.search(/^- \*\*/m);
  return at < 0 ? null : `${changelog.slice(0, at)}${line}\n${changelog.slice(at)}`;
}

// ---- The release ----

async function release(argv) {
  const o = readOptions(argv);
  const repo = resolve(o.repo ?? join(import.meta.dirname, '../../..'));
  const app = join(repo, 'kt-app');
  const tag = `before-${o.id}`;
  const worktree = o.worktree && resolve(o.worktree);
  const rebuildMessage = `Rebuild the site for ${o.id}`;
  /** The number of tests of the last release and its commit, beside the repository's own files, where no push takes it */
  const noted = join(repo, '.git/ktdash-tests');

  // git must answer for this checkout only, never ask a question, and never open an editor
  const env = { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true' };
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE', 'GIT_PREFIX']) delete env[k];
  // On Windows windowsHide also gives a command a console of its own, where Ctrl+C does not reach it. That is right for git's short steps,
  // the push and the putting back, which must not be cut in half, and wrong for what takes long: STOPPABLE.
  const STOPPABLE = { windowsHide: false };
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
  const parents = (sha) => line('log', '-1', '--format=%P', sha);
  const subject = (sha) => line('log', '-1', '--format=%s', sha);
  /** git over the network, before the push */
  const reach = (...args) => { const r = run('git', args, STOPPABLE); if (!r.ok) stop(`git ${args[0]} failed: ${r.err || 'no reason given'}.`); };
  const tags = () => line('tag', '--list', 'before-*').split('\n').filter(Boolean);

  /** Runs one of kt-app's commands. The command is always a fixed text of this file: it goes through a shell, as npm needs on Windows. */
  const inApp = async (command) => {
    await look();
    const r = run(command, [], { cwd: app, shell: true, ...STOPPABLE });
    await look();
    const all = `${r.out}\n${r.err}`;
    if (!r.ok) {
      console.error(all.trim().split('\n').slice(-60).join('\n'));
      stop(`"${command}" failed; the end of what it printed is above.`);
    }
    return all;
  };
  const say = (text) => console.log(text);

  // What has happened so far: decides what a stop has to undo, and what it must leave alone
  const state = { before: null, tip: null, tagged: false, merge: null, changelog: null, rebuilt: null, sent: false };

  /** Hears a Ctrl+C that came while a command ran, and stops for it as long as nothing was sent. */
  let told = false;
  const look = async () => {
    await new Promise((go) => { setTimeout(go, 50); });
    if (!pressed || told) return;
    if (!state.sent) stop('Ctrl+C was pressed.');
    told = true;
    say('(Ctrl+C came after the release was sent to origin: this goes on to the end)');
  };

  try {
    // 1. Everything is as expected before anything is touched
    const { before, tip, day } = preflight();
    state.before = before; state.tip = tip;
    await look();
    say(`1. ${repo} is clean, on main at ${short(before)}, the same as origin; ${o.branch} is at ${short(tip)}`);
    // What would only be found at the push is asked now, before the tests: a file no backup may get, and a branch a remote refuses
    const large = largeFiles(branchTips());
    say(`   Large new files on all branches here: ${large}`);
    const read = readVerdicts(tip);
    say(`   Verdicts: ${read}`);
    let trial = trialPushes(before, branchTips());
    say(`   Trial pushes: ${trial.said}`);
    await look();

    // 2.
    git('tag', tag, before);
    state.tagged = true;
    say(`2. Tag ${tag} at ${short(before)}`);

    await look();
    // 3. The commit that was looked at is merged, not whatever the branch has become since
    const merged = tryGit('merge', '--no-ff', '--no-edit', '-m', o['merge-message'], tip);
    if (!merged.ok) stop(`${o.branch} does not merge into main: ${(merged.out.trim() || merged.err).replaceAll('\n', '; ')}.`);
    const merge = commitOf('HEAD');
    if (parents(merge) !== `${before} ${tip}`) stop('The merge did not give one commit with main and the branch as its parents.');
    state.merge = merge;
    say(`3. Merged as ${short(merge)}`);
    await look();
    const books = bookText(before, merge);
    say(`   Book text: ${books}`);

    // 4.
    const tests = countTests(await inApp('npm run check'));
    say(`4. Type check passed, ${tests} tests passed`);
    const workflow = join(repo, '.github/workflows/check.yml');
    const other = otherNode(existsSync(workflow) ? readFileSync(workflow, 'utf8') : '', process.versions.node);
    if (other) say(`   ATTENTION: ${other}`);

    // 5.
    await inApp('npm run build:site');
    const again = countTests(await inApp('npm test'));
    if (again !== tests) stop(`${tests} tests ran before the build and ${again} after it.`);
    const files = listed(await inApp('npm run check:sw'));
    const links = Number((await inApp('node scripts/check-links.ts')).match(/links: (\d+) in /)?.[1] ?? stop('check-links.ts did not say how many links it looked at.'));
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

    const entry = changelogLine(o.changelog, o['release-name'], new Date(day));
    const facts = { id: o.id, mode: o.publish ? 'publish' : 'rehearsal', mergeCommit: merge, releaseCommit: null, tests, cache, files, links, runs: null, left: [], leftOut: trial.leftOut };

    if (!o.publish) {
      if (!withLine(readFileSync(join(repo, 'CHANGELOG.md'), 'utf8'), entry)) stop('CHANGELOG.md has no entry to put the new line above.');
      say(`\nmerged as: ${subject(merge)}`);
      say(`With --publish this would be committed as "Rebuild the site for ${o.id}":`);
      for (const c of [...built, ' M CHANGELOG.md']) say(`  ${c}`);
      say(`with this line in CHANGELOG.md:\n  ${entry}`);
      say(`and pushed: main to origin, then all branches to ${backups().join(' and ') || 'no other remote'}.\n`);
      const left = putBack();
      if (left) return ended(`Nothing was pushed. ${left}`);
      const blind = ['expect-tests', 'expect-cache'].filter((k) => !o[k]).map((k) => `--${k}`);
      if (o.leave) {
        const blobs = new Map(names('ls-tree', '-r', '-z', merge).map((l) => [l.slice(l.indexOf('\t') + 1), l.split(/[ \t]/)[2]]));
        const changed = names('diff', '--name-only', '-z', '--no-renames', before, merge);
        const like = (commit) => {
          const there = new Map(names('ls-tree', '-r', '-z', commit).map((l) => [l.slice(l.indexOf('\t') + 1), l.split(/[ \t]/)[2]]));
          // With what that commit changed and the release no longer does: such a file is not among `changed`
          const all = [...new Set([...changed, ...names('diff', '--name-only', '-z', '--no-renames', `${before}...${commit}`)])];
          const other = all.filter((f) => there.get(f) !== blobs.get(f));
          return { same: all.length - other.length, other };
        };
        const note = existsSync(noted) ? readFileSync(noted, 'utf8').trim().split(' ') : [];
        writeFileSync(resolve(o.leave), leaveBlock({
          day: longDay(new Date(today())), tip, branch: o.branch, main: short(before), json: JSON.stringify(facts), backups: trial.said, large, verdicts: read, books, tests,
          testsOnMain: note[0] === before ? Number(note[1]) : null, branchSame: like(tip), seen: o.seen && commitOf(o.seen), seenSame: o.seen && like(o.seen),
          files: changed.map((f) => [f, blobs.get(f)]),
        }), { flag: 'wx' });
        say(`The block "Before leave" is in ${resolve(o.leave)}.`);
      }
      if (blind.length) say(`Without ${blind.join(' and ')} nothing was compared with what the reviewers saw; --publish needs both.`);
      tellLeftOut(trial);
      say(`Rehearsal passed. Nothing was pushed; ${repo} is as it was.`);
      return done(facts);
    }

    // 9.
    await look();
    if (inTheWay()) stop('The rebuilt site was not committed.');
    const path = join(repo, 'CHANGELOG.md');
    const text = withLine(readFileSync(path, 'utf8'), entry) ?? stop('CHANGELOG.md has no entry to put the new line above.');
    state.changelog = text;
    writeFileSync(path, text);
    git('add', '-A', '--', 'app', 'sw.js', 'CHANGELOG.md');
    // The paths once more: what somebody else staged in this moment stays out, and the clean check below finds it
    git('commit', '-m', rebuildMessage, '-m', o.trailer, '--', 'app', 'sw.js', 'CHANGELOG.md');
    const rebuilt = commitOf('HEAD');
    if (parents(rebuilt) !== merge || subject(rebuilt) !== rebuildMessage) stop('The commit on top of main is not the rebuild this script made.');
    state.rebuilt = rebuilt;
    if (listed(await inApp('npm run check:sw')) !== files) stop('The offline list changed between the build and the commit.');
    if (changes().length) stop(`The checkout is not clean after the commit: ${changes().map((c) => c.slice(3)).join(', ')}.`);
    if (line('rev-list', '--first-parent', `${before}..refs/heads/main`) !== `${rebuilt}\n${merge}`) stop('main does not hold exactly the merge and the rebuild on top of what was live.');
    say(`9. Committed as ${short(rebuilt)}`);
    say(`   with this line in CHANGELOG.md:\n  ${entry}`);

    // 10. Asked first with --dry-run, so that a remote that would refuse stops the release while nothing is out
    const out = `${rebuilt}:refs/heads/main`;
    reach('push', '--dry-run', 'origin', out);
    // Once more, since a builder may have committed or pushed while the tests ran
    // The commits looked at here are the ones sent, not whatever a branch has become since
    const tips = branchTips();
    largeFiles(tips);
    trial = trialPushes(rebuilt, tips);
    facts.leftOut = trial.leftOut;
    await look(); // the last moment to stop
    state.sent = true;
    const pushed = tryGit('push', 'origin', out);
    if (!pushed.ok) {
      // Refused, or did only the answer get lost? Ask, don't guess.
      const now = tryGit('ls-remote', '--exit-code', 'origin', 'refs/heads/main');
      const there = now.ok ? now.out.split('\t')[0] : null;
      if (there && there !== rebuilt) state.sent = false;
      if (there !== rebuilt) stop(`The push to origin failed${there ? '' : ', and origin does not say whether it arrived'}: ${pushed.err}.`);
    }
    for (const r of backups()) git('push', r, ...trial.sends[r]);
    writeFileSync(noted, `${rebuilt} ${tests}\n`);
    say(`10. Pushed main to origin${backups().length ? `, ${trial.leftOut.length ? 'the branches' : 'all branches'} to ${backups().join(' and ')}` : ''}`);
    tellLeftOut(trial);
    await look(); // a Ctrl+C during the push is answered here: with --offline nothing further down listens

    // 11 and 12.
    if (o.offline) say('11. and 12. Skipped (--offline): the GitHub runs and the live site were not looked at');
    else {
      const site = githubRepo(line('remote', 'get-url', 'origin'));
      facts.runs = await waitForRuns(`${site.owner}/${site.name}`, rebuilt);
      say(`11. GitHub: check (${facts.runs.check}) and pages (${facts.runs.pages}) passed`);
      await waitForSite(liveSw(site), cache, rebuilt);
      say(`12. The live site shows ${cache}`);
      say(`    ${liveLook(liveSw(site).replace(/sw\.js$/, ''))}`);
    }

    // 13. The release is out: whatever goes wrong from here on is about tidying only
    facts.releaseCommit = rebuilt;
    try { tidy(); } catch (e) {
      facts.left = leftovers();
      console.error(`NOT TIDIED UP. The release ${short(rebuilt)} is out${o.offline ? '' : ' and confirmed'}; only the tidying is left. ${e.message} Still there: ${facts.left.join(', ') || 'nothing'}.`);
      done(facts);
      return 1;
    }
    say(`13. Removed the tag, the branch ${o.branch}${worktree ? ` and its worktree ${worktree}` : ''}`);
    return done(facts);
  } catch (error) {
    let e = error;
    if (!state.sent) await look().catch((key) => { e = key; }); // the command failed because of the key: say that
    const why = e instanceof Stop ? e.message : `Something unexpected went wrong: ${e?.stack ?? e}`;
    if (state.sent) {
      return ended(`${why} The release ${short(state.rebuilt)} was sent to origin, so nothing was taken back and the tag ${tag} was kept: see "When it stops after the push" in the README.`);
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

  /** Every branch here with its commit */
  function branchTips() { return new Map(line('for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/heads').split('\n').map((l) => l.split(' '))); }

  /** Every file on a branch here that no remote is known to have. Returns what to say, and stops at one that is too large for any backup to get */
  function largeFiles(tips) {
    const objects = git('rev-list', '--objects', ...new Set(tips.values()), '--not', '--remotes');
    const r = run('git', ['cat-file', '--batch-check=%(objecttype) %(objectsize) %(objectname) %(rest)'], { input: objects });
    if (!r.ok) stop(`The sizes of the new files could not be read: ${r.err}.`);
    const files = r.out.split('\n').map((l) => l.match(/^blob (\d+) ([0-9a-f]{40}) (.+)$/)).filter(Boolean).map(([, size, blob, path]) => ({ size: Number(size), blob, path }));
    const onMain = (path) => { const s = tryGit('cat-file', '-s', `refs/heads/main:${path}`); return s.ok ? Number(s.out) : 0; };
    const found = tooLarge(files, onMain);
    const judged = (o['judged-large'] ?? '').split(';').map((j) => j.trim()); // '<path>: <who and why>', one after another
    const unjudged = found.filter((f) => !judged.some((j) => j.startsWith(`${f.path}: `)));
    const first = unjudged.length ? unjudged : found;
    const where = first.slice(0, 5).map((f) => {
      const commit = git('log', '--branches', '--not', '--remotes', '-m', '--format=%H', `--find-object=${f.blob}`).split('\n').filter(Boolean).at(-1);
      const on = commit ? line('for-each-ref', '--format=%(refname:short)', '--contains', commit, 'refs/heads').replaceAll('\n', ', ') : 'a branch here';
      return `${f.path} (${f.size} bytes) in commit ${commit ? short(commit) : '?'} on ${on}`;
    }).join('; ') + (first.length > 5 ? ` and ${first.length - 5} more` : '');
    if (unjudged.length) stop(`A new file is too large to go to the backups unseen: ${where}. Is it text of a book (the book tools' own file names stop it at any size), a store or a picture a script left behind? See "A large file" in the README. If it may stay: --judged-large '<path>: <who judged it and why>', several with a semicolon between.`);
    return found.length ? `${where}; judged: ${o['judged-large']}` : `none over 300 kB but in app/, data/, img/ and maps/ (${files.length} new files)`;
  }

  /** The verdicts on the commit that goes out. Returns what to say; a real publish without two stops */
  function readVerdicts(tip) {
    const judged = o['judged-verdicts'] && `; judged: ${o['judged-verdicts']}`;
    let said = 'not read, no --package';
    let enough = false;
    if (o.package) {
      const found = verdicts(readFileSync(resolve(o.package), 'utf8'), tip) ?? stop(`${o.package} has no "## Review".`);
      const say = (all) => all.map((h) => `"${h}"`).join(', ');
      said = `${found.publish.length} \`publish\` at ${short(tip)}${found.publish.length ? `: ${say(found.publish)}` : ''}${found.against.length ? `; AGAINST IT at this commit: ${say(found.against)}` : ''}${found.other.length ? `; ${found.other.length} more verdicts do not name this commit near their heading` : ''}`;
      enough = found.publish.length >= 2 && !found.against.length;
    }
    if (o.publish && !enough && !judged) stop(`Two verdicts \`publish\` at the commit that goes out are needed, and none against it. Found: ${said}. If a person has read them, say who and why with --judged-verdicts.`);
    return said + (judged ?? '');
  }

  /**
   * Asks each remote with --dry-run what it would say: of origin for main, of the backups for every branch here. Refused for the package or for main:
   * it stops. Refused for somebody else's branch: that one stays out of the push. Returns { leftOut, sends, said }.
   */
  function trialPushes(main, tips) {
    const own = [o.branch, 'main'], leftOut = [], sends = {}, skipped = [];
    const branches = [...tips.keys()];
    for (const r of ['origin', ...backups()]) {
      const onWeb = line('remote', 'get-url', '--push', r).split('\n').some((url) => !existsSync(resolve(repo, url)));
      if (o.offline && onWeb) { skipped.push(r); continue; }
      if (r === 'origin') { if (main === state.before) reach('push', '--dry-run', '--porcelain', r, `${main}:refs/heads/main`); continue; }
      const specs = (all) => all.map((b) => `${tips.get(b)}:refs/heads/${b}`);
      const t = run('git', ['push', '--dry-run', '--porcelain', r, ...specs(branches)], STOPPABLE);
      const refused = refusedIn(t.out);
      if (!t.ok && !refused.length) stop(`git push --dry-run to ${r} failed: ${t.err || 'no reason given'}.`);
      const mine = refused.find((x) => own.includes(x.branch));
      if (mine) stop(`${r} refuses ${mine.branch}: ${mine.why}. Its copy holds a commit that is no longer on the branch here (an amended commit, a rebase?). ${mine.branch === 'main' ? 'Look at that remote before anything else.' : `Never force it: give the branch a new name, the commit stays the one that was read (git branch -m ${mine.branch} ${mine.branch}-2), and use that name from here on.`}`);
      leftOut.push(...refused.map((x) => `${x.branch} on ${r}`));
      sends[r] = specs(branches.filter((b) => !refused.some((x) => x.branch === b)));
    }
    const asked = ['origin', ...backups()].filter((r) => !skipped.includes(r));
    return { leftOut, sends, said: [asked.length && `${asked.join(', ')} take ${leftOut.length ? 'what goes out' : 'everything'}`, leftOut.length && `refused and left out: ${leftOut.join(', ')}`, skipped.length && `${skipped.join(', ')} not asked (--offline)`].filter(Boolean).join('; ') };
  }
  function tellLeftOut({ leftOut }) {
    if (leftOut.length) say(`ATTENTION: NOT backed up, because the remote refuses them: ${leftOut.join(', ')}. Tell whoever works there: a commit was rewritten.`);
  }

  /** Holds the text the package adds against the books, where this PC has them. Never prints a word of it */
  function bookText(before, merge) {
    const tool = resolve(o.booktext ?? join(repo, '../Planning/tools/booktext.mjs'));
    if (!existsSync(tool)) return `not looked (${tool} is not there)`;
    const added = addedLines(git('-c', 'core.quotePath=false', 'diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', '--src-prefix=a/', '--dst-prefix=b/', before, merge, '--', '.', ':!data', ':!app', ':!sw.js', ':!img', ':!maps'));
    if (!Object.keys(added).length) return 'no added line outside data/';
    const folder = mkdtempSync(join(tmpdir(), 'ktdash-added-'));
    try {
      for (const [path, text] of Object.entries(added)) {
        mkdirSync(dirname(join(folder, path)), { recursive: true });
        writeFileSync(join(folder, `${path}.txt`), text);
      }
      const r = run(process.execPath, [tool, folder], STOPPABLE);
      const last = r.out.trim().split('\n').at(-1);
      const total = last.match(/^booktext: .* in (\d+) of (\d+) text files/);
      if (!total || Number(total[2]) !== Object.keys(added).length) return `not looked (${(r.err || last || 'no answer').split('\n')[0]})`;
      const runs = runsIn(r.out, basename(folder), BOOK_WORDS);
      if (!runs.length) return `${total[2]} files with added lines, no run of ${BOOK_WORDS} words or more; ${last}`;
      const where = runs.map((x) => `${x.path}:${x.line} (${x.words} words, ${x.book})`).join('; ');
      if (!o['judged-book-text']) stop(`The package adds runs of ${BOOK_WORDS} words or more that also stand in a book: ${where}. Look at each; if they may stay, say who judged it with --judged-book-text.`);
      return `${where}; judged: ${o['judged-book-text']}`;
    } finally { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  }

  /** The live site in a fresh Edge, with and without a network. The release is out, so this never stops anything: it says what it saw */
  function liveLook(address) {
    const r = run(process.execPath, [join(import.meta.dirname, 'live.mjs'), address], { timeout: 240_000 });
    const last = r.out.trim().split('\n').at(-1) || r.err.split('\n')[0] || 'no answer within four minutes';
    return `${r.ok ? '' : 'ATTENTION: '}${last}`;
  }

  /** Looks, changes nothing (but what `git fetch` learns), and stops when anything is not as it should be. */
  function preflight() {
    if (o.leave) {
      const path = resolve(o.leave);
      if (o.publish) stop('--leave belongs to the rehearsal: what it writes is read before the leave is given.');
      if (existsSync(path) || !existsSync(dirname(path))) stop(`--leave names a new file in a folder that exists, and ${path} is not that.`);
      const inside = relative(repo, path);
      if (!inside.startsWith('..') && !isAbsolute(inside)) stop('--leave may not name a file in the checkout.');
    }
    if (o.package && !existsSync(resolve(o.package))) stop(`There is no package file ${resolve(o.package)}.`);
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
    else reach('fetch', '--no-tags', 'origin');
    if (o.publish && !o.offline) {
      const site = githubRepo(line('remote', 'get-url', 'origin')) ?? stop('origin is not a GitHub address, so the live site cannot be found from it.');
      // Asked now, while nothing is out: after the push it is the only way to see whether GitHub took the release
      const r = gh('run', 'list', '--repo', `${site.owner}/${site.name}`, '--limit', '1', '--json', 'databaseId');
      if (!r.ok) stop(`gh cannot read the runs of ${site.owner}/${site.name}, so nobody would see whether the release arrived (is it installed, and signed in? \`gh auth status\` tells): ${r.err}.`);
    }
    const theirs = commitOf('refs/remotes/origin/main') ?? stop('origin has no main.');
    if (theirs !== before) stop(`main is at ${short(before)} and origin/main at ${short(theirs)}: they must be the same.`);
    if (o['expect-main'] && !before.startsWith(o['expect-main'].toLowerCase())) stop(`main is at ${short(before)}, and the rehearsal ran on ${short(o['expect-main'])}: another release went out since. Rehearse again on today's main, and ask for the leave with the new numbers.`);

    const tip = commitOf(`refs/heads/${o.branch}`) ?? stop(`There is no branch ${o.branch} here.`);
    // Windows finds a branch in other capitals too, and everything further down compares the name letter by letter
    if (!branchTips().has(o.branch)) stop(`There is no branch ${o.branch} here: git spells it in other capitals.`);
    if (o.commit && !tip.startsWith(o.commit.toLowerCase())) stop(`${o.branch} is at ${short(tip)}, not at the reviewed commit ${o.commit}.`);
    if (o.seen && !commitOf(o.seen)) stop(`There is no commit ${o.seen} here (--seen).`);
    if (tryGit('merge-base', '--is-ancestor', tip, before).ok) stop(`${o.branch} holds nothing that main does not have.`);
    const added = names('diff', '--name-only', '-z', '--no-renames', '--diff-filter=A', `${before}...${tip}`);
    // The checkout is clean, so a file already there is one git ignores: the merge would overwrite it without a word
    // With two merge bases `added` also names files that main has: git knows those, and the merge leaves them
    const known = new Set(names('ls-files', '-z'));
    const inTheWay = added.filter((f) => !known.has(f) && existsSync(join(repo, f)));
    if (inTheWay.length) stop(`The branch brings files that are already in ${repo} and not in git, and the merge would overwrite them: ${inTheWay.slice(0, 5).join(', ')}.`);
    if (names('diff', '--name-only', '-z', `${before}...${tip}`, '--', 'kt-app/package-lock.json').length) stop('The branch changes package-lock.json, and this script does not install packages: publish it by hand.');
    checkWorktree();
    return { before, tip, day: releaseDay() };
  }

  /** Today by git's clock, in the PC's own time zone (node does not know it): git ends its identity with the seconds and the zone. */
  function today() {
    // Either of these would have git answer for another zone or another moment
    const own = { ...env };
    delete own.TZ;
    delete own.GIT_COMMITTER_DATE;
    const r = run('git', ['var', 'GIT_COMMITTER_IDENT'], { env: own });
    const [, seconds, sign, hours, minutes] = r.out.match(/ (\d+) ([+-])(\d\d)(\d\d)\s*$/) ?? stop(`git did not say what day it is: ${r.err || 'no reason given'}.`);
    const zone = (sign === '-' ? -1 : 1) * (hours * 3600 + minutes * 60);
    return isoDay(new Date((Number(seconds) + zone) * 1000));
  }

  /** The day of the new changelog line, as YYYY-MM-DD: --date, or else today, and never before the newest line's */
  function releaseDay() {
    const now = today();
    const tomorrow = isoDay(new Date(Date.parse(now) + 86_400_000));
    const log = join(repo, 'CHANGELOG.md');
    const text = existsSync(log) ? readFileSync(log, 'utf8') : '';
    // The newest line is the one the new line goes above, as in withLine(). Without one there is nothing to compare with
    const at = text.search(/^- \*\*/m);
    let newest = null;
    if (at >= 0) {
      const first = text.slice(at).split('\n')[0];
      const written = first.match(/^- \*\*(\d{1,2} [A-Z][a-z]+ \d{4})/)?.[1];
      const date = new Date(`${written} UTC`);
      const named = `"${first.slice(0, 60).trim()}"`;
      // A day that does not exist, such as 31 February, does not print back the same
      if (!written || Number.isNaN(date.getTime()) || longDay(date) !== written) stop(`The newest line of CHANGELOG.md has no date that can be read: ${named}. Mend it first.`);
      newest = isoDay(date);
      if (newest > tomorrow) stop(`The newest line of CHANGELOG.md is more than one day after today (${now}): ${named}. Mend it first.`);
    }
    if (!o.date) return newest > now ? newest : now;
    if (newest && o.date < newest) stop(`--date ${o.date} is before the newest line of CHANGELOG.md, of ${newest}.`);
    if (o.date > tomorrow) stop(`--date ${o.date} is more than one day after today, ${now}.`);
    return o.date;
  }

  function worktrees() {
    return git('worktree', 'list', '--porcelain', '-z').split('\0\0').filter(Boolean).map((block) => {
      const lines = block.split('\0');
      return { path: lines[0].slice('worktree '.length), branch: lines.find((l) => l.startsWith('branch '))?.slice('branch '.length), locked: lines.find((l) => /^locked( |$)/.test(l)) };
    });
  }
  /** Can the one named worktree go, with nothing in it that is only there? */
  function checkWorktree() {
    const holder = worktrees().find((w) => w.branch === `refs/heads/${o.branch}`);
    if (!worktree) {
      if (holder && o.publish) stop(`${o.branch} is checked out in ${holder.path}: name it with --worktree, or the branch cannot be deleted.`);
      return;
    }
    const same = (a, b) => existsSync(a) && existsSync(b) && realpathSync.native(a) === realpathSync.native(b);
    if (!holder || !same(holder.path, worktree)) stop(`${worktree} is not the worktree of ${o.branch}.`);
    if (holder.locked) stop(`The worktree ${worktree} is locked (${holder.locked.slice('locked '.length) || 'no reason given'}), so git would not remove it: \`git worktree unlock\` it, or ask who locked it.`);
    const open = changes(worktree);
    if (open.length) stop(`The worktree ${worktree} holds work that is not committed: ${open.slice(0, 5).map((c) => c.slice(3)).join(', ')}.`);
    const ignored = names('-C', worktree, 'ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory');
    const own = lostWith(ignored, (folder) => readdirSync(join(worktree, folder)));
    if (own.length) stop(`The worktree ${worktree} holds files that git ignores and that would be lost with it: ${own.slice(0, 5).join(', ')}.`);
    const linked = ignored.filter((f) => lstatSync(join(worktree, f.replace(/\/$/, ''))).isSymbolicLink());
    if (linked.length) stop(`${linked.join(', ')} in the worktree ${worktree} is a link to another folder: remove the link by hand first.`);
  }

  /**
   * Did somebody else work in the checkout meanwhile? HEAD must be main, and on top of the starting point there may be the merge and
   * the rebuild of this script and nothing else. Returns null, or a sentence: then nothing may be committed or undone here.
   */
  function inTheWay() {
    const head = tryGit('symbolic-ref', '--quiet', 'HEAD').out.trim();
    if (head !== 'refs/heads/main') return `Somebody checked out ${head.replace('refs/heads/', '') || 'a single commit'} in ${repo} while this ran`;
    for (const f of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD']) {
      const other = commitOf(f);
      if (other && !(f === 'MERGE_HEAD' && other === state.tip)) return `Somebody started a merge, cherry-pick or revert in ${repo} while this ran`;
    }
    const on = tryGit('rev-list', '--first-parent', '--reverse', `${state.before}..refs/heads/main`);
    if (!on.ok || !tryGit('merge-base', '--is-ancestor', state.before, 'refs/heads/main').ok) return `Somebody moved main in ${repo} while this ran`;
    const there = on.out.split('\n').filter(Boolean);
    // By their commits when they are known, or by what they are when it stopped before it could note them
    const own = [
      (c) => (state.merge ? c === state.merge : parents(c) === `${state.before} ${state.tip}`),
      (c) => (state.rebuilt ? c === state.rebuilt : parents(c) === there[0] && subject(c) === rebuildMessage),
    ];
    const foreign = there.find((c, i) => !own[i]?.(c));
    if (foreign) return `Somebody committed on main in ${repo} while this ran: ${short(foreign)} "${subject(foreign)}"`;
    return there.length < [state.merge, state.rebuilt].filter(Boolean).length ? `Somebody moved main in ${repo} while this ran` : null;
  }

  /**
   * Undoes the script's own steps and nothing else. Returns null when the checkout is exactly as it was, or a sentence saying what is
   * not. It never uses `git reset --hard`: --keep does the same to a clean checkout and refuses to write over a file somebody changed meanwhile.
   */
  function putBack() {
    const who = inTheWay();
    if (who) return `${who}. So nothing was undone and the tag ${tag} was kept: see "When somebody worked in the checkout meanwhile" in the README.`;
    // Another git program (an editor, another session) may hold the lock of the index for a moment
    const until = Date.now() + 10_000;
    const undo = (...args) => {
      for (;;) {
        const r = tryGit(...args);
        if (r.ok || !/\.lock'/.test(r.err) || Date.now() > until) return r;
        wait(0.5);
      }
    };
    if (commitOf('MERGE_HEAD') === state.tip) undo('merge', '--abort');
    undo('reset', '--quiet');
    undo('checkout', '--quiet', 'HEAD', '--', 'app', 'sw.js');
    const log = join(repo, 'CHANGELOG.md');
    if (state.changelog !== null && existsSync(log) && readFileSync(log, 'utf8') === state.changelog) undo('checkout', '--quiet', 'HEAD', '--', 'CHANGELOG.md');
    undo('clean', '--quiet', '-f', '-d', '--', 'app/assets');
    const back = undo('reset', '--quiet', '--keep', state.before);
    if (!back.ok || commitOf('refs/heads/main') !== state.before) {
      return `The checkout could not be put back to ${short(state.before)} (${back.err}), and the tag ${tag} was kept: see "When the checkout could not be put back" in the README.`;
    }
    const left = changes().map((c) => c.slice(3));
    tryGit('tag', '-d', tag);
    state.tagged = false;
    return left.length ? `main is back at ${short(state.before)}, but these files are changed and were left alone, as they may be somebody's work: ${left.join(', ')}.` : null;
  }

  function gh(...args) { return run('gh', args, { timeout: 60_000 }); }
  /** The answer of gh as data, when it is what was asked for, or else null: then it counts as not read, and is asked again */
  function answered(text, fits) {
    try {
      const data = JSON.parse(text);
      return fits(data) ? data : null;
    } catch { return null; }
  }

  async function waitForRuns(repository, commit) {
    let runs = null, err;
    for (const end = Date.now() + 4 * 60 * 1000; ; wait(10)) {
      await look();
      const r = gh('run', 'list', '--repo', repository, '--commit', commit, '--limit', '20', '--json', 'databaseId,workflowName,name,headSha');
      const list = r.ok ? answered(r.out, Array.isArray) : null;
      err = !r.ok ? r.err || 'gh gave no reason' : list ? null : 'the answer of gh was not a list of runs';
      if (list) runs = pickRuns(list, commit);
      if (runs) break;
      if (Date.now() + 10_000 > end) {
        stop(err ? `For four minutes GitHub's list of runs could not be read (${err}), so it is not known whether the runs passed.`
          : `GitHub did not start both runs ("${RUNS.check}" and "${RUNS.pages}") for ${short(commit)} within four minutes.`);
      }
    }
    for (const [name, id] of Object.entries(runs)) {
      const what = `The GitHub run "${RUNS[name]}" (${id})`;
      for (const end = Date.now() + 20 * 60 * 1000; ; wait(10)) {
        await look();
        if (run('gh', ['run', 'watch', String(id), '--repo', repository, '--exit-status', '--interval', '10'], { timeout: Math.max(1000, end - Date.now()) }).ok) break;
        // The run failed, or only the watching did: ask what GitHub itself says
        const r = gh('run', 'view', String(id), '--repo', repository, '--json', 'status,conclusion');
        // A run that has ended has a conclusion: without one the answer is not what was asked for
        const seen = r.ok ? answered(r.out, (v) => Boolean(v?.status && (v.status !== 'completed' || v.conclusion))) : null;
        if (seen?.status === 'completed' && seen.conclusion === 'success') break;
        if (seen?.status === 'completed') stop(`${what} did not pass: GitHub calls it "${seen.conclusion}".`);
        if (Date.now() + 10_000 > end) {
          const why = !r.ok ? `GitHub could not be asked: ${r.err || 'gh gave no reason'}` : seen ? `GitHub calls it "${seen.status}"` : 'the answer of gh could not be read';
          stop(`${what} was not seen to end within twenty minutes (${why}). It may still pass.`);
        }
      }
    }
    return runs;
  }

  async function waitForSite(url, cache, commit) {
    let seen = null;
    const end = Date.now() + 5 * 60 * 1000;
    for (let i = 0; ; i++) {
      await look();
      // A new address each time: GitHub's servers keep an answer for ten minutes
      const r = run('curl', ['--silent', '--show-error', '--fail', '--location', '--max-time', '20', `${url}?${short(commit)}-${i}`]);
      seen = r.ok ? cacheName(r.out) : null;
      if (seen === cache) return;
      if (Date.now() + 10_000 > end) break;
      wait(10);
    }
    stop(`After five minutes ${url} shows ${seen ?? 'no cache name'}, not ${cache}.`);
  }

  /** The tag, and the one worktree and the one branch named on the command line, those only when main holds the branch. */
  function tidy() {
    git('tag', '-d', tag);
    const inMain = git('branch', '--merged', 'main', '--format=%(refname)').split('\n').includes(`refs/heads/${o.branch}`);
    if (!inMain) stop(`${o.branch} holds commits that main does not have, so neither it nor its worktree was deleted.`);
    checkWorktree();
    // Without --force: git itself refuses when something in it is not committed
    if (worktree) {
      git('worktree', 'remove', worktree);
      if (existsSync(worktree)) stop(`git took the worktree out of its list, but the folder ${worktree} is still there.`);
    }
    const tip = commitOf(`refs/heads/${o.branch}`);
    git('branch', '-d', o.branch);
    for (const r of backups()) {
      // The lease: only while the copy there is the commit that main holds
      if (line('ls-remote', r, `refs/heads/${o.branch}`)) git('push', `--force-with-lease=refs/heads/${o.branch}:${tip}`, r, `:refs/heads/${o.branch}`);
    }
  }
  /** What tidy() would have removed and is still there */
  function leftovers() {
    const there = [];
    if (tags().includes(tag)) there.push(`the tag ${tag}`);
    if (worktree && existsSync(worktree)) there.push(`the folder ${worktree}`);
    if (commitOf(`refs/heads/${o.branch}`)) there.push(`the branch ${o.branch}`);
    for (const r of backups()) {
      const asked = tryGit('ls-remote', r, `refs/heads/${o.branch}`);
      if (!asked.ok || asked.out.trim()) there.push(`${asked.ok ? '' : 'perhaps '}the branch on ${r}`);
    }
    return there;
  }
}

function readOptions(argv) {
  let o;
  try { o = parseArgs({ args: argv, options: OPTIONS, strict: true, allowPositionals: false }).values; } catch (e) { stop(`${e.message}.`); }
  const needed = ['branch', 'id', 'merge-message', 'changelog', ...(o.publish ? ['commit', 'trailer', 'expect-main', 'expect-tests', 'expect-cache'] : [])];
  const missing = needed.filter((k) => !o[k]?.trim());
  if (missing.length) stop(`Missing: ${missing.map((k) => `--${k}`).join(', ')}.`);
  for (const k of Object.keys(OPTIONS)) {
    if (typeof o[k] === 'string' && (/[\r\n]/.test(o[k]) || !o[k].trim())) stop(`--${k} must be one line of text.`);
  }
  const shape = (k, pattern, what) => { if (o[k] !== undefined && !pattern.test(o[k])) stop(`--${k} must be ${what}, not "${o[k]}".`); };
  shape('id', /^WP-\d+(?:[a-z][1-9]?)?$/, 'the id of one package or part, such as WP-44, WP-84a or WP-84a1');
  shape('branch', /^wp\/[\w.-]+$/, 'the branch of a package, such as wp/WP-44-publish-script');
  if (!o.branch.startsWith(`wp/${o.id}-`)) stop(`${o.branch} is not a branch of ${o.id}.`);
  if (o.date !== undefined) {
    const date = new Date(o.date);
    // An invalid date has no toISOString, and a day such as 30 February is taken for one in March
    if (Number.isNaN(date.getTime()) || isoDay(date) !== o.date) stop(`--date must be a day written YYYY-MM-DD, not "${o.date}".`);
  }
  shape('commit', /^[0-9a-f]{7,40}$/i, 'the reviewed commit, at least seven of its characters');
  shape('seen', /^[0-9a-f]{7,40}$/i, 'the commit the readers saw, at least seven of its characters');
  for (const k of ['judged-verdicts', 'judged-large', 'judged-book-text']) shape(k, /\S+\s+\S+\s+\S+/, 'who judged it and why, in words');
  shape('expect-main', /^[0-9a-f]{7,40}$/i, 'the commit of main the rehearsal ran on, at least seven of its characters');
  shape('expect-tests', /^[1-9]\d*$/, 'a number');
  shape('expect-cache', /^ktdash21-[0-9a-f]{12}$/, 'a cache name, such as ktdash21-0123456789ab');
  shape('trailer', /^[A-Za-z-]+: \S.*$/, 'a line such as "Co-Authored-By: Name <address>"');
  return o;
}

// Only when run as a script, not when the test imports the readers above
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  // Not the end of the script: it stops at its next look(), and puts the checkout back
  process.on('SIGINT', () => { pressed = true; });
  try { process.exitCode = await release(process.argv.slice(2)); } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.error(`STOPPED. ${e.message} Nothing was changed and nothing was pushed.`);
    process.exitCode = 1;
  }
}
