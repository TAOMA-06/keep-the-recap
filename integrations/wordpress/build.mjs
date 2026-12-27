import { copyFileSync, mkdirSync, mkdtempSync, chmodSync, rmSync, utimesSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const stage = mkdtempSync(join(tmpdir(), 'placement-check-'));

function archive(name, prefix, files) {
  const filename = name + '.zip';
  mkdirSync(join(stage, prefix), { recursive: true });
  const inputs = files.map((file) => {
    const relative = prefix + basename(file);
    const destination = join(stage, relative);
    copyFileSync(join(root, file), destination);
    chmodSync(destination, 0o644);
    // Stable timestamps across independent builds.
    utimesSync(destination, 946684800, 946684800);
    return relative;
  });
  execFileSync('zip', ['-X', '-q', filename, ...inputs], {
    cwd: stage,
    env: { ...process.env, TZ: 'UTC' },
  });
  copyFileSync(join(stage, filename), join(root, 'dist', filename));
  console.log('Built dist/' + filename);
}

try {
  mkdirSync(join(root, 'dist'), { recursive: true });
  archive('placement-check', 'placement-check/', [
    'integrations/wordpress/plugin/placement-check.php',
    'integrations/wordpress/plugin/admin.js',
    'integrations/wordpress/plugin/admin.css',
    'public/kit/placement-check.js',
    'LICENSE',
  ]);
  // The two photos and disposable posts belong only in the demonstration.
  archive('placement-check-playground', '', [
    'integrations/wordpress/lab/blueprint.json',
    'integrations/wordpress/lab/seed.php',
    'dist/placement-check.zip',
    'public/images/prints.webp',
    'public/images/portrait.webp',
  ]);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
