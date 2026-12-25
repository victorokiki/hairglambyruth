// Builds deploy/hairglam-site.zip, ready to upload to cPanel. Run with `npm run package`.
// For another salon, give its folder: `npm run package -- path/to/its/salon-folder`.
import { execFileSync } from 'node:child_process';
import { cp, lstat, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

const site = 'deploy/site';
const zip = 'deploy/hairglam-site.zip';
const salon = process.argv[2] ?? 'salon';
// Stops here, before anything is deleted, if the salon's details are missing or broken.
const { name } = JSON.parse(await readFile(path.join(salon, 'salon.json'), 'utf8'));

await rm('deploy', { recursive: true, force: true });
await mkdir('deploy');

await cp('.next/standalone', site, { recursive: true, verbatimSymlinks: true });
await cp('.next/static', path.join(site, '.next/static'), { recursive: true });
await cp('public', path.join(site, 'public'), { recursive: true });
// Cleared first, so one salon's files can never travel in another's upload.
await rm(path.join(site, 'salon'), { recursive: true, force: true });
await cp(salon, path.join(site, 'salon'), { recursive: true });

// Only used to make the photo sizes before upload, and compiled for this computer's operating system.
await rm(path.join(site, 'node_modules/sharp'), { recursive: true, force: true });
await rm(path.join(site, 'node_modules/@img'), { recursive: true, force: true });

async function walk(dir, found = []) {
  for (const entry of await readdir(dir)) {
    const full = path.join(dir, entry);
    const info = await lstat(full);
    found.push({ full, entry, info });
    if (info.isDirectory()) await walk(full, found);
  }
  return found;
}

// Secrets belong in cPanel's environment variables, never in the upload.
for (const { full, entry } of await walk(site)) {
  if (/^\.env/.test(entry)) await rm(full, { force: true });
}

const files = await walk(site);
const problems = [];
for (const { full, entry, info } of files) {
  if (/^\.env/.test(entry)) problems.push(`secrets file: ${full}`);
  if (info.isSymbolicLink()) problems.push(`link that won't survive a zip: ${full}`);
  // Compiled for Windows, so it can't run on a Linux server.
  if (/\.(node|dll|exe)$/.test(entry)) problems.push(`Windows-only file: ${full}`);
}
if (problems.length) {
  console.error(`Not safe to upload:\n${problems.join('\n')}`);
  process.exit(1);
}

// Windows' own tar can make zips. Git Bash's tar, which may come first on the PATH, can't.
const entries = await readdir(site);
const zipFile = path.resolve(zip);
if (process.platform === 'win32') {
  const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-c', '-f', zipFile, ...entries], { cwd: site, stdio: 'inherit' });
} else {
  execFileSync('zip', ['-qr', zipFile, ...entries], { cwd: site, stdio: 'inherit' });
}
console.log(`Ready to upload for ${name}: ${zip}`);
