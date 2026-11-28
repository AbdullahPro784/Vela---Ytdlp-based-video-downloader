import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'docs', 'screenshots');
const distUrl = 'file:///C:/Users/User/Desktop/Web%20Apps/Vela/dist/index.html';
const chromeExe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const targets = [
  { name: '01-downloader-main.png', url: `${distUrl}?view=downloader` },
  { name: '02-format-inspector.png', url: `${distUrl}?view=downloader&inspect=1` },
  { name: '03-media-library.png', url: `${distUrl}?view=library` },
  { name: '04-subscriptions.png', url: `${distUrl}?view=subscriptions` },
  { name: '05-history-logs.png', url: `${distUrl}?view=history` },
  { name: '06-settings-general.png', url: `${distUrl}?view=settings&tab=general` },
  { name: '07-settings-template-builder.png', url: `${distUrl}?view=settings&tab=downloads` },
  { name: '08-command-spotlight.png', url: `${distUrl}?spotlight=1` },
  { name: '09-embedded-terminal.png', url: `${distUrl}?terminal=1` },
  { name: '10-batch-import.png', url: `${distUrl}?view=downloader&batch=1` },
];

for (const t of targets) {
  const outFile = path.join(outDir, t.name);
  const profileDir = path.join(process.env.TEMP || 'C:\\Windows\\Temp', `chrome_prof_${Date.now()}_${Math.random().toString(36).substring(2)}`);
  
  console.log(`Capturing: ${t.name}...`);
  const cmd = `"${chromeExe}" --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files --user-data-dir="${profileDir}" --virtual-time-budget=3500 --screenshot="${outFile}" --window-size=1280,820 "${t.url}"`;
  
  try {
    execSync(cmd, { stdio: 'ignore', timeout: 15000 });
  } catch (err) {
    // Chrome sometimes exits with 0 or non-zero in headless
  }
  
  // Clean profile
  try {
    fs.rmSync(profileDir, { recursive: true, force: true });
  } catch {}
}

console.log('\nAll done! Verifying files:');
const files = fs.readdirSync(outDir);
for (const file of files) {
  const stat = fs.statSync(path.join(outDir, file));
  console.log(`- ${file}: ${(stat.size / 1024).toFixed(1)} KB`);
}
