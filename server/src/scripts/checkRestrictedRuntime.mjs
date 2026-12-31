// Run with the restricted server environment only. Never print URLs, identities or rows.
import {runtimeProbe} from '../store/runtimeProbe.js';

export async function checkRestricted(client) {
  const stream=client.connection.stream;
  if(!stream.encrypted || !stream.authorized)throw Error('TLS verification required');
  await client.query('BEGIN READ ONLY');
  try {
    const restricted=(await client.query(runtimeProbe)).rows[0]?.restricted===true;
    if(!restricted)throw Error('Restricted login required');
    const result=await roleDiagnostics(client);
    return {verifiedTLS:true,restricted,...result};
  } finally {await client.query('ROLLBACK')}
}

export async function roleDiagnostics(client){
    const {rows:[result]}=await client.query(`
      SELECT count(*)::int AS tables,
        count(*) FILTER (WHERE row_security_active(c.oid))::int AS rls_active,
        has_column_privilege(current_user,'bazaar.cod_orders','total_paise','INSERT')
          AS order_insert,
        has_column_privilege(current_user,'bazaar.appointments','data','INSERT')
          AS booking_insert,
        has_column_privilege(current_user,'bazaar.appointments','data','UPDATE')
          AS booking_update
      FROM pg_class c WHERE c.relnamespace='bazaar'::regnamespace
        AND c.relname IN ('shoppers','shopper_profiles','sessions','cart_lines','wishes','appointments','cod_orders')`);
    return result;
}

if(import.meta.main){
  let pool,client;
  try{
    if(process.env.NODE_ENV!=='production'||!process.env.MARKET_DATABASE_URL||!process.env.MARKET_CA_PEM)
      throw Error('Private configuration missing');
    ({pool}=await import('../store/postgres.js'));
    client=await pool.connect();
    const result=await checkRestricted(client);
    console.log(JSON.stringify(result));
    if(result.tables!==7||result.rls_active!==7||result.order_insert||result.booking_insert||result.booking_update)
      process.exitCode=1;
  }catch{
    console.error('Runtime check blocked. Verify restricted production settings, TLS and schema permissions.');
    process.exitCode=1;
  }finally{client?.release(true);await pool?.end()}
}
