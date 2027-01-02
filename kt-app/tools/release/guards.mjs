// What publish.mjs looks at besides the tests, as readers without side effects: tests/publish-guards.test.ts holds each of them.

/** A new file larger than this, outside the folders of the published site, is looked at by a person before any backup gets it */
export const LARGE = 300_000;
/** Names the book tools give to the text of a book (read.py, words.py): in no commit, however small each file is */
const STORE = /(^|\/)(p\d{4}\.(json|txt)|pages[^/]*\.jsonl?|(_words|books-text|books-check)\/.+)$/;
/**
 * Of the files new to the remotes, [{ size, path }], those that stop a release: larger than LARGE, outside app/, data/, img/ and maps/, and more
 * than half as large again as the file of that name on main; and every file named as a store of book text, of any size. `onMain(path)` gives its size there, or 0.
 */
export const tooLarge = (files, onMain) => files.filter((f) => !/^(app|data|img|maps)\//.test(f.path)
  && (STORE.test(f.path) || (f.size > LARGE && f.size > 1.5 * onMain(f.path))));

/** The branches a trial push with --porcelain names as refused: [{ branch, why }] */
export const refusedIn = (output) => [...output.matchAll(/^!\t[^:\t]*:refs\/heads\/(\S+)\t(.*)$/gm)].map(([, branch, why]) => ({ branch, why: why.trim() }));

const HASH = /\b[0-9a-f]{7,40}\b/g;
/**
 * The verdicts in the "## Review" of a package file. One verdict is a "### " section whose heading holds `publish`, `fix first` or `ask Lawrence` in
 * backticks. It is about the commit its heading names, or, when that names none, about those its first 900 characters name, by seven characters or
 * more. When `commit` is not among them the verdict is under `other`, and a person has to read it: so are a verdict that only the running text gives and one whose commit is named further down.
 */
export function verdicts(text, commit) {
  const after = text.replaceAll('\r\n', '\n').split(/^## Review\b.*$/m)[1];
  if (after === undefined) return null;
  const found = { publish: [], against: [], other: [] };
  for (const section of after.split(/^## /m)[0].split(/^(?=### )/m)) {
    const heading = section.startsWith('### ') ? section.split('\n')[0].slice(4).trim() : '';
    const verdict = heading.match(/`(publish|fix first|ask Lawrence)`/)?.[1];
    if (!verdict) continue;
    const here = (heading.match(HASH) ?? section.slice(0, 900).match(HASH) ?? []).some((h) => commit.startsWith(h));
    found[!here ? 'other' : verdict === 'publish' ? 'publish' : 'against'].push(heading);
  }
  return found;
}

/**
 * The added lines of a `git diff -U0`, as { path: text } with every line at its own number: a tool that names file and line then names the
 * right one. Where lines are left out stands a word no book holds, so that two places are never read as one sentence.
 */
export function addedLines(diff) {
  const files = {};
  let lines = null, at = 0;
  for (const l of diff.split('\n')) {
    if (l.startsWith('diff --git ')) lines = null;
    else if (!lines && l.startsWith('+++ b/')) { lines = []; files[l.slice(6).replace(/\t$/, '')] = lines; }
    else if (l.startsWith('@@ ')) { at = Number(l.match(/^@@ -\S+ \+(\d+)/)[1]); while (lines && lines.length < at - 1) lines.push('xqzx'); }
    else if (lines && l.startsWith('+')) lines.push(l.slice(1));
  }
  return Object.fromEntries(Object.entries(files).filter(([, all]) => all.length).map(([f, all]) => [f, `${all.join('\n')}\n`]));
}
/** The runs of `words` words or more in the answer of Planning/tools/booktext.mjs: [{ path, line, words, book }]. `folder` is what the paths begin with */
export const runsIn = (output, folder, words) => [...output.matchAll(/^(.+):(\d+) {2}(\d+) words {2}(.+)$/gm)]
  .map(([, file, line, n, book]) => ({ path: file.replaceAll('\\', '/').split(`${folder}/`).at(-1).replace(/\.txt$/, ''), line: Number(line), words: Number(n), book }))
  .filter((r) => r.words >= words);

/** The block "Before leave" for the package file. Every number in it is the script's own: f is what publish.mjs gathered */
export function leaveBlock(f) {
  const list = (all) => all.map((x) => `\`${x}\``).join(', ');
  const same = (who, { same, other }) => `${same} of ${same + other.length} files of the package go out as they are at ${who}${other.length ? `; not the same there: ${list(other)}` : ''}.`;
  return [
    `### Before leave, ${f.day} (written by publish.mjs)`, '',
    `Rehearsal of \`${f.tip}\` (\`${f.branch}\`) onto \`main\` \`${f.main}\`, the same as \`origin/main\`: passed. Last line: \`${f.json}\`.`, '',
    `- **Backups:** ${f.backups}`,
    `- **Large new files on all branches here:** ${f.large}`,
    `- **Verdicts:** ${f.verdicts}`,
    `- **Book text:** ${f.books}`,
    `- **Tests:** ${f.tests}${f.testsOnMain === null ? "; main's own number was not noted here" : `; main has ${f.testsOnMain}, so ${f.tests - f.testsOnMain >= 0 ? '+' : ''}${f.tests - f.testsOnMain}`}.`,
    `- **The same as read?** ${same(`the branch, \`${f.tip.slice(0, 8)}\``, f.branchSame)}${f.seen ? ` ${same(`\`${f.seen.slice(0, 8)}\`, which the readers saw`, f.seenSame)}` : ''}`,
    `- **Files that differ from \`main\`,** with git's sum of what goes out:`,
    ...f.files.map(([path, sum]) => `  - \`${path}\` ${sum ? sum.slice(0, 12) : 'goes'}`),
    `- **The script does not know** what nobody looked at. Say it here, by hand: `, '',
  ].join('\n');
}
