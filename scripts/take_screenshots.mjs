import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'docs', 'screenshots');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 1. Simple static file server for dist/
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
  let filePath = path.join(distDir, reqPath);

  if (!fs.existsSync(filePath)) {
    filePath = path.join(distDir, 'index.html');
  }

  const ext = path.extname(filePath);
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  try {
    const data = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  } catch (err) {
    res.writeHead(404);
    res.end('Not found');
  }
});

const PORT = 4173;
server.listen(PORT, async () => {
  console.log(`Static server running at http://127.0.0.1:${PORT}`);

  // Find Chrome or Edge
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  let browserExe = candidates.find((p) => fs.existsSync(p));
  if (!browserExe) {
    console.error('No Chrome or Edge found!');
    process.exit(1);
  }
  console.log(`Using browser: ${browserExe}`);

  const cdpPort = 9222;
  const tempProfile = path.join(rootDir, '.temp_chrome_profile');

  const browser = spawn(browserExe, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${tempProfile}`,
    '--window-size=1280,820',
    '--hide-scrollbars',
    '--disable-gpu',
    `http://127.0.0.1:${PORT}`,
  ]);

  // Wait for CDP endpoint to be ready
  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 300));
    try {
      const resp = await fetch(`http://127.0.0.1:${cdpPort}/json`);
      const list = await resp.json();
      if (list && list.length > 0 && list[0].webSocketDebuggerUrl) {
        wsUrl = list[0].webSocketDebuggerUrl;
        break;
      }
    } catch {}
  }

  if (!wsUrl) {
    console.error('Failed to get WebSocket debugger URL from Chrome');
    browser.kill();
    server.close();
    process.exit(1);
  }

  console.log(`Connecting to CDP: ${wsUrl}`);
  const ws = new WebSocket(wsUrl);

  let msgId = 1;
  const pending = new Map();

  function sendCommand(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(data.error);
      else resolve(data.result);
    }
  };

  await new Promise((resolve) => (ws.onopen = resolve));

  // Enable Page & Runtime
  await sendCommand('Page.enable');
  await sendCommand('Runtime.enable');

  // Wait for initial load
  await new Promise((r) => setTimeout(r, 2000));

  async function evalCode(expression) {
    return sendCommand('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
  }

  async function takeScreenshot(fileName) {
    const res = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join(outDir, fileName);
    fs.writeFileSync(outPath, buffer);
    console.log(`Saved screenshot: ${fileName} (${(buffer.length / 1024).toFixed(1)} KB)`);
  }

  try {
    // 1. Downloader Main View
    console.log('Capturing: Downloader Main View...');
    await evalCode(`
      window.velaStore.getState().setActiveView('downloader');
      window.velaStore.getState().clearInspected();
      window.velaStore.getState().setSpotlightOpen(false);
      window.velaStore.getState().setTerminalOpen(false);
    `);
    await new Promise((r) => setTimeout(r, 800));
    await takeScreenshot('01-downloader-main.png');

    // 2. Format Inspector Dialog
    console.log('Capturing: Format Inspector...');
    await evalCode(`
      window.velaStore.getState().inspectUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    `);
    await new Promise((r) => setTimeout(r, 1200));
    await takeScreenshot('02-format-inspector.png');

    // 3. Media Library View
    console.log('Capturing: Media Library...');
    await evalCode(`
      window.velaStore.getState().clearInspected();
      window.velaStore.getState().setActiveView('library');
    `);
    await new Promise((r) => setTimeout(r, 800));
    await takeScreenshot('03-media-library.png');

    // 4. Subscriptions View
    console.log('Capturing: Subscriptions...');
    await evalCode(`
      window.velaStore.getState().setActiveView('subscriptions');
    `);
    await new Promise((r) => setTimeout(r, 800));
    await takeScreenshot('04-subscriptions.png');

    // 5. History & Logs View
    console.log('Capturing: History & Logs...');
    await evalCode(`
      window.velaStore.getState().setActiveView('history');
    `);
    await new Promise((r) => setTimeout(r, 800));
    await takeScreenshot('05-history-logs.png');

    // 6. Settings View
    console.log('Capturing: Settings...');
    await evalCode(`
      window.velaStore.getState().setActiveView('settings');
    `);
    await new Promise((r) => setTimeout(r, 800));
    await takeScreenshot('06-settings.png');

    // 7. Command Spotlight (Ctrl + P)
    console.log('Capturing: Command Spotlight...');
    await evalCode(`
      window.velaStore.getState().setActiveView('downloader');
      window.velaStore.getState().setSpotlightOpen(true);
    `);
    await new Promise((r) => setTimeout(r, 800));
    await takeScreenshot('07-command-spotlight.png');

    // 8. Embedded Terminal (Ctrl + T)
    console.log('Capturing: Embedded Terminal...');
    await evalCode(`
      window.velaStore.getState().setSpotlightOpen(false);
      window.velaStore.getState().setTerminalOpen(true);
    `);
    await new Promise((r) => setTimeout(r, 800));
    await takeScreenshot('08-embedded-terminal.png');

    console.log('All screenshots captured successfully!');
  } catch (err) {
    console.error('Error taking screenshots:', err);
  } finally {
    ws.close();
    browser.kill();
    server.close();
    try {
      fs.rmSync(tempProfile, { recursive: true, force: true });
    } catch {}
    process.exit(0);
  }
});
