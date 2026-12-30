// Static checks of the review artifacts. No platform API calls or hosted credentials.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicEnvGuard } from '../../publicEnvGuard.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r', '');
const spec = read('render.yaml');
const entries = [...spec.matchAll(/^      - key: (\w+)\n        (value|sync): (.+)$/gm)];

test('Render uses the reviewed non-automatic service with a guarded start command', () => {
  const reviewed = read('../../docs/phase6-render.md');
  const fence = String.fromCharCode(96).repeat(3);
  assert.equal(spec.trim(), reviewed.split(fence+'yaml')[1].split(fence)[0].trim());
  assert.match(spec,/^    name: mrcas-bazaar-api$/m);
  assert.match(spec,/^    branch: integration\/phase6-combined$/m);
  assert.doesNotMatch(spec,/college-feedback/);
  for (const field of ['rootDir: server','autoDeployTrigger: "off"','buildCommand: npm ci --omit=dev',
    'startCommand: node src/server.js','healthCheckPath: /api/v1/health']) {
    assert.ok(spec.includes('    '+field+'\n'));
  }
  assert.doesNotMatch(spec, /preDeployCommand|seed:|migrat|pg_restore/);
});

test('all production safety flags match the backend startup guard', () => {
  const vars = Object.fromEntries(entries.map(([,name,kind,value])=>[name,kind==='sync'?null:JSON.parse(value)]));
  assert.equal(entries.length,17);
  assert.equal(Object.keys(vars).length,17);
  assert.equal(vars.NODE_ENV,'production');
  assert.equal(vars.PAYMENT_MODE,'cod');
  assert.equal(vars.COD_CHECKOUT_ENABLED,'false');
  assert.equal(vars.ALLOW_COD_CANCELLATION,undefined);
  const guard = read('../../server/src/config/env.js').split('const required = {')[1].split('};')[0];
  const switches = [...guard.matchAll(/(\w+): '(true|false)'/g)];
  assert.equal(switches.length,6);
  for (const [,name,value] of switches) assert.equal(vars[name],value);
  for (const name of ['CORS_ORIGIN','MARKET_DATABASE_URL','MARKET_CA_PEM','SUPABASE_URL',
    'SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY']) {
    assert.equal(vars[name],null);
    assert.ok(spec.includes('key: '+name+'\n        sync: false\n'));
  }
});

for (const app of ['client','admin']) {
  const config = JSON.parse(read(app+'.vercel.json'));
  test(app+' uses production Vite commands with no embedded credentials', () => {
    assert.equal(config.git.deploymentEnabled,false);
    assert.equal(config.installCommand,'npm ci');
    assert.equal(config.buildCommand,'npm run build');
    assert.equal(config.outputDirectory,'dist');
    assert.equal(JSON.parse(read('../../'+app+'/package.json')).scripts.build,'vite build');
    assert.equal(config.env,undefined);
    assert.equal(config.build,undefined);
    const env = {VITE_API_URL:'/api/v1',...(app==='admin'?
      {VITE_CUSTOMER_URL:'https://shop.example.invalid'}:{VITE_RAZORPAY_TEST:'false'})};
    publicEnvGuard.configResolved({env,command:'build',mode:'production'});
  });
  test(app+' API prefix wins and deep links use the SPA fallback', () => {
    const [proxy,spa] = config.rewrites;
    assert.equal(config.rewrites.length,2);
    assert.equal(proxy.source,'/api/v1/:path*');
    assert.equal(proxy.destination,'https://phase6-api.invalid/api/v1/:path*');
    assert.equal(spa.destination,'/index.html');
    const matches = new RegExp('^'+spa.source+'$');
    for (const path of ['/api','/api/unknown','/api/v1/health','/api/v1/admin/auth/me','/api/v1/customer/session'])
      assert.equal(matches.test(path),false);
    for (const path of ['/', '/product/example','/shop','/cart','/orders','/login','/dashboard'])
      assert.equal(matches.test(path),true);
    const rules = config.headers.find(r=>r.source==='/api/:path*').headers;
    for (const key of ['Cache-Control','Vercel-CDN-Cache-Control'])
      assert.match(rules.find(x=>x.key===key).value,/no-store/);
  });
}
