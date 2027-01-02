# publish.mjs: one checked package goes live

It does what was typed by hand for every release: merge, check, build, check again, write the changelog line, commit, push, wait for GitHub, look at the live site, tidy up. Always in that order, and it stops at the first thing that is not as expected.

It is for the architect session, for a package whose review and second look both say `publish`. Builders and reviewers never run it with `--publish`.

## Two ways to run it

- **Rehearsal** (as it stands): everything up to and including the build and the checks, in the checkout itself. It prints the merge message, the changelog line with its date, and what it would commit and push, and then puts the checkout back as it was. Nothing is pushed. It takes two to five minutes, the longer the more the PC has to do beside it.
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
| `--expect-main` | The commit of `main` the rehearsal ran on (its first line names it). Needed with `--publish`: when another release went out since, it stops before the tests |
| `--expect-tests` | The number of tests the reviewers saw. Needed with `--publish`; a rehearsal without it says that nothing was compared |
| `--expect-cache` | The cache name the reviewers saw. Needed with `--publish`, as above. The same name means the same files in the offline list; it says nothing about files outside it, such as other pictures and maps |
| `--package` | The package file, with its `## Review`. The script counts the verdicts at the commit that goes out ("The verdicts", below). `--publish` needs it, or `--judged-verdicts` |
| `--judged-verdicts`, `--judged-large`, `--judged-book-text` | Who judged what the script stopped at, and why, in words (`--judged-large` begins each with the file: `'<path>: <who and why>'`): `'the orchestrator: a line for tools, one reading is enough'`. Each opens one stop and no other, and the words stand in the output |
| `--leave` | Rehearsal only: a new file, outside the checkout, into which the script writes the block "Before leave" from its own output |
| `--seen` | The commit the readers saw, when it is not the tip of the branch: the block then says, file by file, whether the same goes out |
| `--booktext` | The tool that holds text against the books. Without it: `Planning/tools/booktext.mjs` beside the checkout |
| `--publish` | For real |
| `--repo` | The checkout to publish from. Without it: the one this script is in |
| `--offline` | Skips what needs GitHub (the runs, the live site, and the fetch when origin is on the web) and says so. Together with `--publish` it only works when every remote is a folder on this computer: it is for the test |

## The steps

1. The checkout is on `main` and clean, `main` is the same as `origin/main`, no other release is under way (a tag `before-...`), the branch is at `--commit`, nothing that git ignores would be lost in the merge, in the build or with the worktree, and the worktree is not locked. The newest changelog line has a date that can be read and is at most one day after today, and `--date`, when given, is a real day, not before that line's and at most one day after today. With `--publish` it also asks `gh` once whether it can read GitHub's runs.
   Then, before any test and in the rehearsal too: the sizes of all new files on all branches here; the verdicts; and a trial push (`--dry-run`) to every remote. **A remote that refuses the package's branch or `main` stops it. A branch of another package that is refused stays out of the push,** and the end says `ATTENTION: NOT backed up` with its name; `leftOut` in the JSON says the same.
2. The tag `before-<id>` marks where `main` was.
3. The reviewed commit is merged with `--no-ff`. What it adds outside `data/` is held against the books.
4. `npm run check`, with the number of tests. When this PC's Node is of another major version than the one `check.yml` names, a line that starts with ATTENTION says so; it stops nothing.
5. `npm run build:site`, `npm test` again, `npm run check:sw`, `node scripts/check-links.ts`.
6. The cache name.
7. No lookbehind in the built files.
8. Nothing changed outside `app/` and `sw.js`. A rehearsal ends here.
9. The changelog line and the commit "Rebuild the site for <id>". The line is printed.
10. The sizes of new files and the trial pushes once more, then `main` to `origin`, then the branches to `backup` and `disk`. The number of tests is noted in `.git/ktdash-tests` for the next rehearsal.
11. The GitHub runs `check` and `pages build and deployment` of that commit: up to four minutes for both to start, up to twenty for each to end. A lost connection is tried again; a run counts as failed only when GitHub says so.
12. The live `sw.js` shows the new cache name, within five minutes. A release that changes no published file keeps its cache name, and then only step 11 says that it is out. Then `live.mjs` opens the live site in a fresh Edge without a window: the offline worker starts, and six addresses open with no network. It takes up to three minutes and asks nobody anything. The release is out by then, so a fault there is said with `ATTENTION` and stops nothing. By hand: `node kt-app/tools/release/live.mjs <address of the site>/`; 0 all opened, 1 something did not, 2 not looked.
13. The tag, the worktree and the branch (here, on `backup` and on `disk`) are removed.
14. One line of JSON: `id`, `mode`, `mergeCommit`, `releaseCommit`, `tests`, `cache`, `files`, `links`, `runs`, `left` (what the tidying left behind, normally nothing), `leftOut` (branches a backup refused). After a rehearsal `releaseCommit` and `runs` are null, and `mergeCommit` names a commit that is gone again.

## What it never does

- It never pushes anything unless it was told `--publish` and every step before the push passed.
- It never forces a push to `main`, and never pushes to origin a commit other than the one it checked.
- Apart from its own tag and its own build files, it never deletes anything but the one worktree and the one branch named on the command line, and those only after the live site is confirmed, only when `main` holds the branch, and never when the worktree holds something that is only there.
- It never starts in a checkout with open work. When a file outside `app/` and `sw.js` changes while it runs, it stops and leaves that file alone, as it may be somebody's work, and names it.
- It never takes a release back.
- It never installs packages: a branch that changes `package-lock.json` is published by hand.
- It never decides that a package is good enough: that is the reviews, and for a page turned on for everyone the owner's word.

## The verdicts

One verdict is a `### ` heading under `## Review` that holds `publish`, `fix first` or `ask Lawrence` in backticks. It counts for the commit its heading names, or, when that names none, for those named in the first 900 characters under it. `--publish` needs two `publish` at the commit that goes out and none against it. **Write the commit into the heading:** of the last 30 releases before this check the script could count two for 24. Of the other six, three did not have two `publish` at that commit, and in three one of the two sections does not name it near its top.

It can be deceived: a section whose heading names no commit counts for every commit near its top, also one it names only as not read. It cannot read a verdict that only the running text gives, a condition ("publish, once he has said yes"), who wrote it, or whether the reader was another than the builder. It counts; it never replaces reading.

## A large file

A new file over 300,000 bytes on any branch of this clone stops a release, because the last step copies every branch to both backups. Not counted: `app/`, `data/`, `img/`, `maps/`, and a file that `main` has already at two thirds of that size or more. A file named as the book tools name their stores (`p0001.txt`, `pages*.json`, `_words/`, `books-text/`, `books-check/`) stops it at any size. **Many small files under names of their own are stopped by nothing:** against that stands only the rule to add files to a commit by name. The line names branch, commit and file. If it is the text of a book, a store or a picture, take it out of the branch's history, not only out of its last commit, with the branch's owner asked first:

```
git log --oneline main..<branch>                                       # the commit before the one that brought it
KTDASH_REWRITE='<why>' git rebase --rebase-merges --onto <commit before> <bad commit>  # in the branch's worktree: the whole bad commit goes
git restore --source=<bad commit> -- <its other files, by name>  # and add and commit these; never the file itself
```

If it may stay: `--judged-large '<path>: <who and why>'`, one for every such file with a semicolon between; a file it does not name stops the run all the same. A commit that a backup has already is not looked at again.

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

## A work branch only grows

Two more hooks in `.githooks`, on as soon as the check above is on: `reference-transaction` refuses whatever would take a commit out of a branch `wp/...` (amend, a rebase, a reset to an older commit, `branch -f`), and `pre-rebase` stops a rebase of one before it begins. The backups may hold the commit already, and would refuse the branch. Both refuse also when nobody reads git's answer (`git ... | head`). Committing, merging `main` in, deleting a branch and `git reset --hard HEAD` go through, and `main` and every other branch are left alone.

**What it does not save:** a refused `git reset --hard <older commit>` has put the files of the worktree back before git asks the hook, so open work is gone; `git reset --hard HEAD` brings the commit's files back. Whoever has to rewrite a branch says why: `KTDASH_REWRITE='<why>' git commit --amend`. Each commit takes up to half a second longer on this PC.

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
