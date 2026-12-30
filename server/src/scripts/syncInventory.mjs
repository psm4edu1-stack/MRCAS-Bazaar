// Dedicated one-shot job. Never imported by the web server or started by a migration.
// Run after a reviewed source count, catalogue changes and at IST offer boundaries.
import pg from 'pg';

const authorize = `SELECT EXISTS (
  SELECT 1 FROM pg_roles
  WHERE rolname=current_user AND NOT rolsuper AND NOT rolbypassrls
    AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication
    AND pg_has_role('bazaar_catalog_sync','USAGE')
    AND NOT pg_has_role('bazaar_runtime','MEMBER')
    AND NOT pg_has_role('bazaar_owner','MEMBER')
    AND NOT pg_has_role('bazaar_admin_stock','MEMBER')
    AND NOT has_table_privilege('bazaar.inventory','INSERT,UPDATE,DELETE')
    AND has_function_privilege('bazaar.sync_inventory_metadata(text,text,integer,numeric,boolean,numeric,date,date,text,text,timestamptz,text[],text[])','EXECUTE')
) AS allowed`;

// Include drafts and soft deletions. Dates and prices stay exact for the SQL
// function, which owns offer evaluation, paise conversion and initial stock.
const catalogue = `SELECT p.id::text, p.name, p.stock_qty, p.price::text,
  p.offer_enabled, p.offer_price::text, p.offer_start_date::text, p.offer_end_date::text,
  p.status, p.product_type, p.deleted_at::text, p.sizes, p.colours,
  c.id IS NOT NULL AS category_found, c.is_active AND c.slug <> 'services' AS visible
  FROM public.products p LEFT JOIN public.categories c ON c.id=p.category_id
  ORDER BY p.id`;
const invoke = `SELECT bazaar.sync_inventory_metadata(
  $1::text,$2::text,$3::integer,$4::numeric,$5::boolean,$6::numeric,$7::date,
  $8::date,$9::text,$10::text,$11::timestamptz,$12::text[],$13::text[])`;

function parameters(row) {
  if (!row.category_found || !row.name?.trim() ||
      ![row.sizes,row.colours].every(a=>Array.isArray(a) && a.every(s=>typeof s==='string' && s.trim()))) {
    throw Error('Incomplete catalogue metadata');
  }
  const status = row.visible && row.stock_qty != null ? row.status : 'archived';
  return [row.id,row.name,row.stock_qty,row.price,row.offer_enabled,row.offer_price,
    row.offer_start_date,row.offer_end_date,status,row.product_type ?? 'unknown',
    row.deleted_at,row.sizes,row.colours];
}

export async function syncInventory(client,{expectedProducts,apply=false}) {
  if (!Number.isSafeInteger(expectedProducts) || expectedProducts<1 || typeof apply!=='boolean') {
    throw Error('Reviewed product count required');
  }
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ'+(apply?'':' READ ONLY'));
  try {
    await client.query("SET LOCAL search_path = pg_catalog");
    await client.query("SET LOCAL lock_timeout = '5s'");
    if (!(await client.query(authorize)).rows[0]?.allowed) throw Error('Dedicated sync role required');
    const {rows}=await client.query(catalogue);
    if (rows.length!==expectedProducts) throw Error('Catalogue count changed');
    const inventory = (await client.query('SELECT product FROM bazaar.inventory ORDER BY product')).rows;
    const ids = new Set(rows.map(p=>p.id));
    const missing = inventory.filter(item=>!ids.has(item.product));
    const calls = rows.map(parameters);
    // NULL price takes the function's deactivation-only branch. No deletes,
    // stock adjustments or changes to existing reservations.
    for (const {product} of missing) {
      calls.push([product,null,null,null,false,null,null,null,'archived','unknown',null,[],[]]);
    }
    if (apply) for (const args of calls) await client.query(invoke,args);
    await client.query(apply?'COMMIT':'ROLLBACK');
    return {applied:apply,source:rows.length,missingFromSource:missing.length};
  } catch(error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

async function main() {
  const [count,flag,...extra]=process.argv.slice(2);
  const match=/^--expected-products=([1-9][0-9]*)$/.exec(count);
  if (!match || extra.length || (flag!==undefined && flag!=='--apply')) throw Error('Invalid arguments');
  const uri=process.env.INVENTORY_SYNC_DATABASE_URL;
  const ca=process.env.MARKET_CA_PEM?.replace(/\\n/g,'\n');
  if (!uri || /[?#\s\\]/.test(uri) || !ca) throw Error('Missing secure worker configuration');
  const db=new URL(uri);
  if (!['postgresql:','postgres:'].includes(db.protocol) || !db.hostname ||
      !db.username || !db.password || !/^\/[^/]+$/.test(db.pathname)) throw Error('Invalid connection');
  const client=new pg.Client({connectionString:uri,ssl:{ca,rejectUnauthorized:true},
    connectionTimeoutMillis:10000,statement_timeout:30000});
  try {
    await client.connect();
    console.log(await syncInventory(client,{expectedProducts:Number(match[1]),apply:flag==='--apply'}));
  } finally { await client.end(); }
}
if (import.meta.main) main().catch(()=>{
  console.error('Inventory sync stopped. Verify worker credentials, privileges, source count and metadata before retrying.');
  process.exitCode=1;
});
