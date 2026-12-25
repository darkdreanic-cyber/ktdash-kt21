// node env.mjs <label>: makes the scratch folder <ROOT>/<label>, writes env.sh and env.ps1 into it and prints the same lines,
// which keep everything temporary there. Load the file in every new shell.
import { mkdirSync, statfsSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { ROOT, cli, say, scratch } from './common.mjs';

const freeGb = (drive) => {
  const { bavail, bsize } = statfsSync(`${drive}:/`);
  return Math.round((bavail * bsize) / 1e9);
};

export function prepare(label) {
  if (!label) throw new Error('Which scratch folder? node env.mjs <label>, such as wp43 or rc18/review-WP-43');
  const folder = scratch(label);
  // One store of downloaded packages for every label: a second copy installs from it, with --offline
  const cache = `${ROOT}/npm-cache`;
  mkdirSync(cache, { recursive: true });
  const set = {
    TEMP: `${folder}/tmp`,
    TMP: `${folder}/tmp`,
    npm_config_cache: cache,
    npm_config_update_notifier: 'false',
    npm_config_audit: 'false',
    npm_config_fund: 'false',
    npm_config_prefer_offline: 'true',
    // A copy in scratch that is not itself a repository: git must not climb up into the planning repository
    GIT_CEILING_DIRECTORIES: ROOT,
    KTDASH_CHECK: folder,
  };
  return {
    folder,
    set,
    bash: Object.entries(set).map(([k, v]) => `export ${k}="${v}"`),
    powershell: Object.entries(set).map(([k, v]) => `$env:${k} = '${v}'`),
    freeGb: { C: freeGb('C'), G: freeGb('G') },
  };
}

await cli(import.meta, (args) => {
  const { positionals } = parseArgs({ args, allowPositionals: true });
  const env = prepare(positionals[0]);
  const files = { sh: `${env.folder}/env.sh`, ps1: `${env.folder}/env.ps1` };
  // Written straight, not under another name with a rename: a shell that sends the lines into env.sh itself holds it open, and
  // Windows refuses the rename then. The file holds the lines that are printed and nothing else, so that both ways give one file
  writeFileSync(files.sh, `${env.bash.join('\n')}\n`);
  writeFileSync(files.ps1, `${env.powershell.join('\n')}\n`);
  say(`# bash\n${env.bash.join('\n')}\n# PowerShell\n${env.powershell.join('\n')}\n# Free: C ${env.freeGb.C} GB, G ${env.freeGb.G} GB`);
  say(`# Load it in bash: . "${files.sh}"\n# Load it in PowerShell: . "${files.ps1}"`);
  return { tool: 'env', folder: env.folder, files, set: env.set, freeGb: env.freeGb };
});
