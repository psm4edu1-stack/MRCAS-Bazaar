import { execFileSync } from 'node:child_process';

const site = process.env.BAZAAR_SITE;
if (!['client', 'admin'].includes(site)) throw Error('Set BAZAAR_SITE to client or admin.');
if (site === 'admin' && !process.env.VITE_CUSTOMER_URL) throw Error('Set VITE_CUSTOMER_URL.');

function npm(folder, ...args) {
  const cli = process.env.npm_execpath;
  execFileSync(cli ? process.execPath : 'npm',
    [...(cli ? [cli] : []), '--prefix', folder, ...args], { stdio: 'inherit' });
}

npm('server', 'ci', '--omit=dev', '--include=optional');
npm(site, 'ci', '--include=dev', '--include=optional');
npm(site, 'run', 'build');
