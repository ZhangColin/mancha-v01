import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(import.meta.dirname, '..', '..');
const tactileDir = path.join(root, 'artifacts', 'mancha-tactile');
const distDir = path.join(tactileDir, 'dist', 'public');
const key = process.env.VITE_CLERK_PUBLISHABLE_KEY ?? '';

function fail(message) {
  throw new Error(message);
}

function buildWithKey(publishableKey) {
  try {
    execFileSync('pnpm', ['--filter', '@workspace/mancha-tactile', 'run', 'build'], {
      cwd: root,
      env: {
        ...process.env,
        BASE_PATH: process.env.BASE_PATH || '/',
        PORT: process.env.PORT || '3000',
        VITE_CLERK_PUBLISHABLE_KEY: publishableKey,
      },
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

async function filesUnder(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(entryPath));
    else files.push(entryPath);
  }
  return files;
}

async function main() {
  if (!key.startsWith('pk_live_')) {
    fail('Release auth check requires a Clerk production publishable key in VITE_CLERK_PUBLISHABLE_KEY.');
  }

  if (!buildWithKey(key)) fail('Production frontend build failed with the live Clerk key.');

  const bundleFiles = await filesUnder(distDir);
  let bundle = '';
  for (const file of bundleFiles) {
    bundle += await readFile(file, 'utf8').catch(() => '');
  }
  if (/pk_test_[a-zA-Z0-9_-]{8,}/.test(bundle)) {
    fail('Production bundle contains a Clerk development key.');
  }
  if (!bundle.includes(key)) {
    fail('Production bundle does not contain the injected Clerk production key.');
  }

  const missingKeyBuildPassed = buildWithKey('');
  const developmentKeyBuildPassed = buildWithKey('pk_test_release_check');
  if (missingKeyBuildPassed || developmentKeyBuildPassed) {
    fail('Production build accepted a missing or development Clerk key.');
  }

  console.log('Release auth check passed: live key required and development keys excluded.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Release auth check failed.');
  process.exitCode = 1;
});