# publish.mjs: one checked package goes live

It does what was typed by hand for every release: merge, check, build, check again, write the changelog line, commit, push, wait for GitHub, look at the live site, tidy up. Always in that order, and it stops at the first thing that is not as expected.

It is for the architect session, for a package whose review and second look both say `publish`. Builders and reviewers never run it with `--publish`.

## Two ways to run it

- **Rehearsal** (as it stands): everything up to and including the build and the checks, in the checkout itself. It prints the merge message, the changelog line with its date, and what it would commit and push, and then puts the checkout back as it was. Nothing is pushed. It takes about a minute and a half.
- **For real** (with `--publish`): the same, and then the commit, the push and the rest.

While either runs, `main` in this checkout holds a release that is not out yet. Start no worktree from `main` and change nothing in the checkout until it has ended. The script notices a commit on `main`, another branch checked out, and files changed outside `app/` and `sw.js`. A file somebody puts into `app/` meanwhile stops a run with `--publish` (the offline list no longer fits, or the cache name differs); a rehearsal may not notice it. Either way the file can be cleared away with the build, so `app/` is not a safe place for anybody's work.

## Example

Run it from the main checkout, in Git Bash, with single quotes around the texts: inside them the shell changes nothing. An apostrophe inside is written `'\''`.

```
cd "G:/Claude Code Environment/ktdash-kt21"
node kt-app/tools/release/publish.mjs \
  --id WP-41 --branch wp/WP-41-kt21-one-menu --commit 5263685 \
  --worktree "G:/Claude Code Environment/wt/WP-41" \
  --expect-tests 433 --expect-cache ktdash21-0123456789ab \
  --merge-message 'Kill Team 2021: one menu on every page (WP-41)' \
  --release-name 'fourteenth release' \
  --changelog 'The Kill Team 2021 pages have one menu, so a player'\''s way back is always there.' \
  --trailer 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>'
```

It ends with `Rehearsal passed.` and one line of JSON. Then the same command with `--publish` at the end.

## Options

| Option | Meaning |
| :-- | :-- |
| `--id` | The package or part, such as `WP-41`, `WP-84a` or `WP-84a1`: one letter and one digit at most. Needed |
| `--branch` | Its branch, `wp/WP-41-...`. Needed |
| `--merge-message` | The message of the merge commit: what changed, in the visitor's terms. Needed |
| `--changelog` | The text of the changelog line, without date and release name. Needed |
| `--release-name` | Goes after the date in that line, such as `fourteenth release`. Without it the line has the date only |
| `--date` | The day in the changelog line, as `YYYY-MM-DD`, for the rare day when the printed date is wrong. Without it the day comes from git's clock (the PC's own zone), or from the newest changelog line when that is later. If it is given in the rehearsal, give it with `--publish` too |
| `--commit` | The commit that was reviewed: the branch must be exactly there. Needed with `--publish` |
| `--trailer` | The last line of the rebuild commit, such as `Co-Authored-By: ...`. Needed with `--publish` |
| `--worktree` | The worktree the branch is checked out in, removed at the end. Needed with `--publish` when there is one. A relative path counts from the folder you stand in |
| `--expect-tests` | The number of tests the reviewers saw. Needed with `--publish`; a rehearsal without it says that nothing was compared |
| `--expect-cache` | The cache name the reviewers saw. Needed with `--publish`, as above. The same name means the same files in the offline list; it says nothing about files outside it, such as other pictures and maps |
| `--publish` | For real |
| `--repo` | The checkout to publish from. Without it: the one this script is in |
| `--offline` | Skips what needs GitHub (the runs, the live site, and the fetch when origin is on the web) and says so. Together with `--publish` it only works when every remote is a folder on this computer: it is for the test |

## The steps

1. The checkout is on `main` and clean, `main` is the same as `origin/main`, no other release is under way (a tag `before-...`), the branch is at `--commit`, nothing that git ignores would be lost in the merge, in the build or with the worktree, and the worktree is not locked. The newest changelog line has a date that can be read and is at most one day after today, and `--date`, when given, is a real day, not before that line's and at most one day after today. With `--publish` it also asks `gh` once whether it can read GitHub's runs.
2. The tag `before-<id>` marks where `main` was.
3. The reviewed commit is merged with `--no-ff`.
4. `npm run check`, with the number of tests. When this PC's Node is of another major version than the one `check.yml` names, a line that starts with ATTENTION says so; it stops nothing.
5. `npm run build:site`, `npm test` again, `npm run check:sw`, `node scripts/check-links.ts`.
6. The cache name.
7. No lookbehind in the built files.
8. Nothing changed outside `app/` and `sw.js`. A rehearsal ends here.
9. The changelog line and the commit "Rebuild the site for <id>". The line is printed.
10. A trial push (`--dry-run`) to every remote, then `main` to `origin`, then all branches to `backup` and `disk`.
11. The GitHub runs `check` and `pages build and deployment` of that commit: up to four minutes for both to start, up to twenty for each to end. A lost connection is tried again; a run counts as failed only when GitHub says so.
12. The live `sw.js` shows the new cache name, within five minutes. A release that changes no published file keeps its cache name, and then only step 11 says that it is out.
13. The tag, the worktree and the branch (here, on `backup` and on `disk`) are removed.
14. One line of JSON: `id`, `mode`, `mergeCommit`, `releaseCommit`, `tests`, `cache`, `files`, `links`, `runs`, `left` (what the tidying left behind, normally nothing). After a rehearsal `releaseCommit` and `runs` are null, and `mergeCommit` names a commit that is gone again.

## What it never does

- It never pushes anything unless it was told `--publish` and every step before the push passed.
- It never forces a push to `main`, and never pushes to origin a commit other than the one it checked.
- Apart from its own tag and its own build files, it never deletes anything but the one worktree and the one branch named on the command line, and those only after the live site is confirmed, only when `main` holds the branch, and never when the worktree holds something that is only there.
- It never starts in a checkout with open work. When a file outside `app/` and `sw.js` changes while it runs, it stops and leaves that file alone, as it may be somebody's work, and names it.
- It never takes a release back.
- It never installs packages: a branch that changes `package-lock.json` is published by hand.
- It never decides that a package is good enough: that is the reviews, and for a page turned on for everyone the owner's word.

## When it stops

It prints a line that starts with `STOPPED.` and says why, whether anything was pushed, and how the checkout was left.

**Before the push** there is nothing to do but to mend the cause: the checkout is as it was, unless the line says otherwise (the two headings below).

**Ctrl+C** ends the tests or the build that is running and stops the script the same way, up to the moment right before the push. Give it a few seconds to put the checkout back. After the push it changes nothing: the script goes on to the end. A script that runs in the background gets no Ctrl+C, and stopping its task is a hard end: see "When the computer or the window went down".

**When it stops after the push** the release is on its way or out, and nothing is undone. The tag `before-<id>` stays until the live site is confirmed, and as long as it is there no other release can start. Read the sentence, look at the runs and the live site, do the steps that are left by hand (the list above), and end with `git tag -d before-<id>`.

**When it says `NOT TIDIED UP.`** the release is out, and confirmed unless `--offline` was given; only step 13 is unfinished. The line and `left` in the JSON say what is still there. Most often somebody stands in the worktree's folder or has written something in it. Look at that first, then by hand, as far as it is left:

```
git worktree remove <worktree>
git branch -d <branch>
git push backup --delete <branch>
git push disk --delete <branch>
git tag -d before-<id>
```

### When the computer or the window went down in the middle

The tag is still there. First ask what is live: `git fetch origin`, then `git rev-parse origin/main before-<id>`. Two different commits: it was pushed, so go on as after a stop after the push. Two times the same commit: nothing was pushed. Look at `git status`: `app/`, `sw.js` and `CHANGELOG.md` may be changed, and files that the branch itself changes (`git diff --name-only before-<id>...<branch>`) are the script's half merge, not somebody's work. If anything else is changed, it is somebody's work: save it first. Then put the checkout back. First, if `.git/index.lock` is there and no git program is running, delete that one file. Then:

```
git merge --abort                          # only when git status speaks of a merge
git reset -q                               # it may have stopped between git add and git commit
git checkout HEAD -- app sw.js CHANGELOG.md
git clean -fd app/assets
git reset --keep before-<id> && git tag -d before-<id>   # one line: the tag goes only when the reset worked
```

### When the checkout could not be put back

Another git program held the lock for more than ten seconds, or somebody changed a file that would have to go back. The line quotes git's reason. For a file: save that work elsewhere first. For a lock (`index.lock`): wait until no other git program is running in this checkout; only then, if `.git/index.lock` is still there, delete that one file. Then do the steps above, from `git reset -q` on.

### When somebody worked in the checkout meanwhile

The line says what was found: another branch checked out, a commit on `main` that is not the script's, a merge under way, or `main` moved. Nothing was undone, nothing was pushed, and that work is untouched. Ask whose it is first. Then:

- **Another branch is checked out:** `git status`. What is changed in `app/`, `sw.js` and `CHANGELOG.md` is the script's build: `git reset -q`, `git checkout HEAD -- app sw.js CHANGELOG.md`, `git clean -fd app/assets`. Then `git checkout main` and `git reset --keep before-<id> && git tag -d before-<id>`.
- **A commit on `main`:** keep it under a name first, `git branch saved-work main`. Then the steps under "When the computer or the window went down", from `git reset -q` on. The commit goes back onto `main` with `git cherry-pick <commit>`, when its owner wants it there.
- **A merge, cherry-pick or revert under way:** its owner finishes it or takes it back first; then as above.

## Taking a release back

By hand, and only when the architect session decides it. `releaseCommit` and `mergeCommit` are in the JSON line and in `git log`:

```
git revert --no-edit <releaseCommit>
git revert --no-edit -m 1 <mergeCommit>
git push origin main
```

The site is then what it was before, built files and offline list included; a returning visitor gets it on the second visit. To publish the same branch again later, revert those two reverts first, or git takes its commits for merged.

## The check at the commit

`.githooks/pre-commit` keeps the built site out of work branches. It is a small shell script that git runs before each commit, once it is switched on.

- **It refuses** a commit on a branch whose name begins with `wp/` when the commit would hold a build of its own: something under `app/`, or the line `var CACHE = ...` of `sw.js`, is not as it was where the branch last took `main` in. The message gives the two commands that take the build out.
- **It lets through** everything on `main` and on every other branch, the commit of `publish.mjs` included. On a work branch: any other change of `sw.js`, such as a line in `CORE`; the commit that takes a build out again; and the commit that finishes a `git merge main`, with the built files `main` brings.

It is switched on once for this clone and all its worktrees:

```
git -C "G:/Claude Code Environment/ktdash-kt21" config core.hooksPath "G:/Claude Code Environment/ktdash-kt21/.githooks"
git -C "G:/Claude Code Environment/ktdash-kt21" hook run pre-commit
```

The second must end with 0 and print nothing. If it says `cannot find a hook named pre-commit`, the check is not on: with a wrong path git commits without a word. The path is the full one on purpose. A relative one is looked for in each worktree's own folder, and a branch from before the check has no `.githooks` there.

Switched off: `git -C "G:/Claude Code Environment/ktdash-kt21" config --unset core.hooksPath`.

**What it does not see:** a merge without a conflict, a cherry-pick, a rebase, a commit on no branch and one with `--no-verify` pass at that moment. If a build came into a work branch that way, the next ordinary commit there is refused. (`git merge --squash main` on a work branch is refused: merge without `--squash`.) `/release-check` stays the guard for the branch as a whole.

The setting points at the file in the main checkout: should the release that brought the check ever be taken back there, the check is off without a word.

## The script's own test

`kt-app/tests/publish-script.test.ts` starts the whole script many times. Cut into parts that ran side by side it failed in all of them, and alone it passed (WP-99, part 99b). When it is red on a busy PC, run it alone before you look for a fault: `node --test tests/publish-script.test.ts` in `kt-app`.

## A real Ctrl+C at a chosen moment

`ctrlc/ctrlc.py` runs a program in a Windows pseudo-console and types Ctrl+C into it, as a terminal does, so it shows what the program does when somebody stops it. It waits for words in the output (`--after`, `""` for none), then `--delay` seconds, and presses `--presses` times, a second apart. `--timeout` (90 seconds unless given) ends the program, and `--cwd` is where it starts. From `ctrlc/`:

```
"G:/Claude Code Environment/books-env/venv/Scripts/python.exe" -I ctrlc.py --after ready -- node trial.mjs < /dev/null
{"sent": [0.2], "asked": 1, "ended": 7, "seconds": 0.2, "output": "ready\r\nheard Ctrl+C\r\n"}
```

It ends with 0 only when every key asked for was sent while the program still ran, and with 2 otherwise, whatever the program's own code was. So a second press counts as not sent when the program ended at the first. `trial.mjs` prints `ready`, ends with 7 at a Ctrl+C and by itself after 20 seconds.

WP-44 tried the publish script that way while it looked at the checkout at the start, at the merge right after the tag, during `npm run check`, `build:site` and the second `npm test`, right before the rebuild commit and at the trial pushes, also with three presses a second apart. Its later runs sent twelve presses 0.1 seconds apart into the put-back and two after the push.
