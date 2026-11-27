// Screenshot runner for Skylark Run (development tool, not part of the entry).
// Serves game/ on :8080, then for each entry in shots.json opens the game in
// headless Chromium with the shot's query string, waits on a virtual-time
// budget so the scene renders, and converts the PNG to a JPEG that fits the
// gate (long side at most 1280, short side at least 480, at most 256 KiB).
// Usage: node shots.mjs  (run from this directory; Chromium at
// /opt/meta-chromium/chrome, Python PIL for the JPEG conversion)
import { execFile, spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const CHROME = '/opt/meta-chromium/chrome';
const PORT = 8080;
const SHOTS = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));

function run(command, args) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: 120000, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(`${command} ${args.join(' ')} failed: ${stderr || err.message}`));
      else resolve(stdout);
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      await run('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', url]);
      return;
    } catch {
      await sleep(500);
    }
  }
  throw new Error('server did not come up');
}

const server = spawn(process.execPath, [join(here, 'serve.ts'), '--port', String(PORT)], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', (d) => process.stdout.write(`[serve] ${d}`));
server.stderr.on('data', () => { /* request log goes to stderr; keep quiet */ });

try {
  await waitForServer(`http://localhost:${PORT}/index.html`);
  mkdirSync('/tmp/shots', { recursive: true });
  for (const shot of SHOTS) {
    const png = `/tmp/shots/${shot.name}.png`;
    const url = `http://localhost:${PORT}/${shot.query}`;
    console.log(`shooting ${shot.name} <- ${url}`);
    await run(CHROME, [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--window-size=1280,720',
      '--hide-scrollbars',
      '--virtual-time-budget=9000',
      `--screenshot=${png}`,
      url,
    ]);
    if (!existsSync(png)) throw new Error(`no PNG for ${shot.name}`);
    const jpg = join(here, 'screenshots', shot.name);
    // Convert to JPEG at the gate's size: 1280x720 already fits; quality 82
    // keeps it well under 256 KiB.
    await run('python3', ['-c',
      'import sys; from PIL import Image; '
      + 'im = Image.open(sys.argv[1]).convert("RGB"); '
      + 'im.save(sys.argv[2], "JPEG", quality=82)',
      png, jpg,
    ]);
    console.log(`wrote ${jpg}`);
  }
} finally {
  server.kill();
}
console.log('done');
