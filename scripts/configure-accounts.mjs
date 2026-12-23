// One-time provisioning. Generated credentials travel over stdin, never command arguments.
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
const path = new URL('../.env.account.local', import.meta.url);
let text;
try { text = await readFile(path, 'utf8'); }
catch (error) { if (error.code !== 'ENOENT') throw error; text = `ACCOUNT_SERVICE_KEY=${randomBytes(48).toString('hex')}\n`; await writeFile(path, text, { flag: 'wx', mode: 0o600 }); }
const key = text.match(/^ACCOUNT_SERVICE_KEY=([a-f0-9]{96})/m)?.[1];
if (!key) throw new Error('Invalid local account credential file');
async function run(command) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', command], { cwd: new URL('..', import.meta.url), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let output = ''; child.stdout.on('data', b => { output += b; }); child.stderr.on('data', b => { output += b; });
    child.on('error', reject); child.on('close', code => code === 0 ? resolve() : reject(new Error(output.replaceAll(key, '[redacted]'))));
    child.stdin.end(key + '\n');
  });
}
await run('npx.cmd --yes wrangler secret put ACCOUNT_SERVICE_KEY');
console.log('Worker account credential configured.');
await run('npx.cmd --yes vercel env add ACCOUNT_SERVICE_KEY production --force --sensitive');
console.log('Vercel production account credential configured.');
await run('npx.cmd --yes vercel env add ACCOUNT_SERVICE_KEY preview --force --sensitive');
console.log('Vercel preview account credential configured.');
