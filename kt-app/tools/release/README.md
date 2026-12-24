# publish.mjs: one checked package goes live

It does what was typed by hand for every release: merge, check, build, check again, write the changelog line, commit, push, wait for GitHub, look at the live site, tidy up. Always in that order, and it stops at the first thing that is not as expected.

It is for the architect session, for a package whose review and second look both say `publish`. Builders and reviewers never run it with `--publish`.

## Two ways to run it

- **Rehearsal** (as it stands): everything up to and including the build and the checks, in the checkout itself. It prints what it would commit and push, and then puts the checkout back as it was. Nothing is pushed. It takes about a minute.
- **For real** (with `--publish`): the same, and then the commit, the push and the rest.

While either runs, `main` in this checkout holds a release that is not out yet. Start no worktree from `main` and change nothing in the checkout until it has ended.

## Example

Run it from the main checkout, in Git Bash. In PowerShell put the command on one line.

```
cd "G:/Claude Code Environment/ktdash-kt21"
node kt-app/tools/release/publish.mjs \
  --id WP-41 --branch wp/WP-41-kt21-one-menu --commit 5263685 \
  --worktree "G:/Claude Code Environment/wt/WP-41" \
  --expect-tests 433 --expect-cache ktdash21-0123456789ab \
  --merge-message "Kill Team 2021: one menu on every page (WP-41)" \
  --release-name "fourteenth release" \
  --changelog "The Kill Team 2021 pages have one menu." \
  --trailer "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

It ends with `Rehearsal passed.` and one line of JSON. Then the same command with `--publish` at the end.

## Options

| Option | Meaning |
| :-- | :-- |
| `--id` | The package, such as `WP-41`. Needed |
| `--branch` | Its branch, `wp/WP-41-...`. Needed |
| `--merge-message` | The message of the merge commit: what changed, in the visitor's terms. Needed |
| `--changelog` | The text of the changelog line, without date and release name. Needed |
| `--release-name` | Goes after the date in that line, such as `fourteenth release`. Without it the line has the date only |
| `--commit` | The commit that was reviewed: the branch must be exactly there. Needed with `--publish` |
| `--trailer` | The last line of the rebuild commit, such as `Co-Authored-By: ...`. Needed with `--publish` |
| `--worktree` | The worktree the branch is checked out in, removed at the end. Needed with `--publish` when there is one |
| `--expect-tests` | The number of tests the reviewers saw |
| `--expect-cache` | The cache name the reviewers saw. The same name means the same files |
| `--publish` | For real |
| `--repo` | The checkout to publish from. Without it: the one this script is in |
| `--offline` | Skips what needs GitHub (the runs, the live site, and the fetch when origin is on the web) and says so. Together with `--publish` it only works when every remote is a folder on this computer: it is for the test |

## The steps

1. The checkout is on `main` and clean, `main` is the same as `origin/main`, no other release is under way (a tag `before-...`), the branch is at `--commit`, and nothing that git ignores would be lost in the merge, in the build or with the worktree.
2. The tag `before-<id>` marks where `main` was.
3. The reviewed commit is merged with `--no-ff`.
4. `npm run check`, with the number of tests.
5. `npm run build:site`, `npm test` again, `npm run check:sw`, `node scripts/check-links.ts`.
6. The cache name.
7. No lookbehind in the built files.
8. Nothing changed outside `app/` and `sw.js`. A rehearsal ends here.
9. The changelog line and the commit "Rebuild the site for <id>".
10. A trial push (`--dry-run`) to every remote, then `main` to `origin`, then all branches to `backup` and `disk`.
11. The GitHub runs `check` and `pages build and deployment` of that commit.
12. The live `sw.js` shows the new cache name, within five minutes. A release that changes no published file keeps its cache name, and then only step 11 says that it is out.
13. The tag, the worktree and the branch (here, on `backup` and on `disk`) are removed.
14. One line of JSON: `id`, `mode`, `mergeCommit`, `releaseCommit`, `tests`, `cache`, `files`, `links`, `runs`. After a rehearsal `releaseCommit` and `runs` are null, and `mergeCommit` names a commit that is gone again.

## What it never does

- It never pushes anything unless it was told `--publish` and every step before the push passed.
- It never forces a push to `main`, and never pushes a commit other than the one it checked.
- Apart from its own tag and its own build files, it never deletes anything but the one worktree and the one branch named on the command line, and those only after the live site is confirmed, only when `main` holds the branch, and never when the worktree holds something that is only there.
- It never starts in a checkout with open work. When a file outside `app/` and `sw.js` changes while it runs, it stops and leaves that file alone, as it may be somebody's work, and names it.
- It never takes a release back.
- It never installs packages: a branch that changes `package-lock.json` is published by hand.
- It never decides that a package is good enough: that is the reviews, and for a page turned on for everyone the owner's word.

## When it stops

The last line starts with `STOPPED.` and says why, whether anything was pushed, and how the checkout was left.

**Before the push** there is nothing to do but to mend the cause: the checkout is as it was. Ctrl+C counts as such a stop.

**When it stops after the push** the release is on its way or out, and nothing is undone. The tag `before-<id>` stays until the live site is confirmed, and as long as it is there no other release can start. Read the sentence, look at the runs and the live site, do the steps that are left by hand (the list above), and end with `git tag -d before-<id>`.

**When the computer or the window went down in the middle**, the tag is still there. First ask what is live: `git fetch origin`, then `git rev-parse origin/main before-<id>`. Two times the same commit: nothing was pushed. Look at `git status`: only `app/`, `sw.js` and `CHANGELOG.md` may be changed. Then put the checkout back:

```
git merge --abort                          # only when git status speaks of a merge
git checkout HEAD -- app sw.js CHANGELOG.md
git clean -fd app/assets
git reset --keep before-<id>
git tag -d before-<id>
```

## Taking a release back

By hand, and only when the architect session decides it. `releaseCommit` and `mergeCommit` are in the JSON line and in `git log`:

```
git revert --no-edit <releaseCommit>
git revert --no-edit -m 1 <mergeCommit>
git push origin main
```

The site is then what it was before, built files and offline list included; a returning visitor gets it on the second visit. To publish the same branch again later, revert those two reverts first, or git takes its commits for merged.
