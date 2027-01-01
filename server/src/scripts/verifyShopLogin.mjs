// Run privately in the same process environment as the shop. Never log a DSN.
import {runtimeProbe} from '../store/runtimeProbe.js';
import {googleReadiness} from '../store/googleReadiness.js';
import {roleDiagnostics} from './checkRestrictedRuntime.mjs';

let pool,client;
try {
  if(process.env.NODE_ENV!=='production'||process.env.BAZAAR_SITE!=='client'||
      !process.env.MARKET_DATABASE_URL||!process.env.MARKET_CA_PEM)throw Error();
  // Classify only the configured name. The connection itself is checked below.
  const role=decodeURIComponent(new URL(process.env.MARKET_DATABASE_URL).username).split('.')[0];
  if(/^(postgres|supabase_admin|service_role|anon|authenticated)$/i.test(role)){
    console.error('BLOCK: prohibited configured database login. No connection attempted.');
    process.exitCode=1;
    throw Error();
  }
  console.log(JSON.stringify({configuredStage:role==='bazaar_api_stage'}));
  ({pool}=await import('../store/postgres.js'));
  client=await pool.connect();
  const stream=client.connection.stream;
  if(!stream.encrypted||!stream.authorized)throw Error();
  await client.query('BEGIN READ ONLY');
  await client.query("SET LOCAL statement_timeout='8s'");
  const {rows:[identity]}=await client.query(`SELECT
    current_user=session_user AS unchanged,
    session_user='bazaar_api_stage' AS matches_stage,
    session_user='postgres' AS privileged_name,
    current_setting('transaction_read_only')='on' AS read_only`);
  const {rows:[access]}=await client.query(runtimeProbe);
  const core=await roleDiagnostics(client);
  const {rows:[google]}=await client.query(googleReadiness);
  console.log(JSON.stringify({tls:true,...identity,...access,...core,googleReady:google.ready}));
  if(!identity.unchanged||!identity.matches_stage||!identity.read_only||!access.restricted||
    !google.ready||core.tables!==7||core.rls_active!==7||core.order_insert||core.booking_insert||core.booking_update)
    process.exitCode=1;
} catch {
  console.error('Verification incomplete. Check the approved runtime environment, TLS and SQL permissions privately.');
  process.exitCode=1;
} finally {
  if(client){
    await client.query('ROLLBACK').catch(()=>{process.exitCode=1});
    client.release(true);
  }
  await pool?.end();
}
