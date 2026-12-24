// node env.mjs <label>: makes the scratch folder <ROOT>/<label> and prints the lines that keep everything temporary in it.
import { statfsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { ROOT, cli, say, scratch } from './common.mjs';

const freeGb = (drive) => {
  const { bavail, bsize } = statfsSync(`${drive}:/`);
  return Math.round((bavail * bsize) / 1e9);
};

export function prepare(label) {
  if (!label) throw new Error('Which scratch folder? node env.mjs <label>, such as wp43 or rc18/review-WP-43');
  const folder = scratch(label);
  const set = {
    TEMP: `${folder}/tmp`,
    TMP: `${folder}/tmp`,
    npm_config_cache: `${folder}/npm`,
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
  say(`# bash\n${env.bash.join('\n')}\n# PowerShell\n${env.powershell.join('\n')}\n# Free: C ${env.freeGb.C} GB, G ${env.freeGb.G} GB`);
  return { tool: 'env', folder: env.folder, set: env.set, freeGb: env.freeGb };
});
