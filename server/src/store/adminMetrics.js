import {PERMISSIONS} from '../config/roles.js';

// Use order snapshots, never today's catalogue prices. No delivery or contact data.
export async function summary(db,role) {
  const finance=PERMISSIONS.VIEW_REVENUE.includes(role);
  const {rows:[row]}=await db.query(`
    SELECT count(*)::int AS orders,
      count(*) FILTER(WHERE status NOT IN ('Delivered','Cancelled'))::int AS pending,
      count(*) FILTER(WHERE collected_at IS NOT NULL)::int AS paid,
      count(*) FILTER(WHERE status='Delivered' AND collected_at IS NULL)::int AS outstanding,
      coalesce(sum(total_paise) FILTER(WHERE status<>'Cancelled'),0) AS gross,
      coalesce(sum(total_paise) FILTER(WHERE collected_at IS NOT NULL),0) AS collected,
      (SELECT count(*)::int FROM bazaar.design_requests) AS requests,
      (SELECT count(*)::int FROM bazaar.design_requests WHERE data->>'status' NOT IN ('Delivered','Cancelled','Rejected')) AS open_requests,
      (SELECT count(*)::int FROM bazaar.appointments) AS bookings,
      (SELECT count(*)::int FROM bazaar.appointments WHERE data->>'status' IN ('Pending','Confirmed')
        AND data->>'eventDate' >= to_char(now() AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD')) AS upcoming
    FROM bazaar.cod_orders`);
  return {
    totalOrders:row.orders, pendingOrders:row.pending,
    pendingPayments:finance?row.outstanding:null, paidOrders:finance?row.paid:null,
    grossRevenue:finance?Number(row.gross)/100:null, collectedRevenue:finance?Number(row.collected)/100:null,
    customRequestsCount:row.requests,pendingCustomRequests:row.open_requests,
    serviceBookingsCount:row.bookings,upcomingBookings:row.upcoming,
  };
}

export async function categorySales(db,store,finance) {
  const buckets=new Map(store.categories.map(c=>[c.id,{category:c.name,prodCount:0,unitsSold:0,revenue:finance?0:null}]));
  const missing={category:'Unclassified or archived',prodCount:0,unitsSold:0,revenue:finance?0:null};
  const products=new Map();
  for(const p of store.products){
    const category=buckets.get(p.categoryId)||missing;
    category.prodCount++;
    products.set(String(p.id),category);
  }
  const {rows}=await db.query(`
    SELECT item->>'product' AS product,sum((item->>'qty')::int) AS units,
      sum((item->>'qty')::numeric*(item->>'unitPaise')::numeric) AS amount
    FROM bazaar.cod_orders CROSS JOIN LATERAL jsonb_array_elements(items) AS item
    WHERE status<>'Cancelled' GROUP BY 1`);
  for(const row of rows){
    const bucket=products.get(row.product)||missing;
    bucket.unitsSold+=Number(row.units);
    if(finance)bucket.revenue+=Number(row.amount);
  }
  const result=[...buckets.values()];
  if(missing.unitsSold||missing.prodCount)result.push(missing);
  if(finance)for(const bucket of result)bucket.revenue/=100;
  return result;
}

export async function customerStats(db,role,page=1){
  // WhatsApp guest orders have no reliable account key. Never merge by phone.
  const {rows:[stats]}=await db.query(`
    SELECT count(*)::int AS "uniqueCustomers",count(*) FILTER(WHERE n>1)::int AS "repeatCustomers",
      coalesce(sum(n),0)::int AS "deliveryOrders"
    FROM (SELECT shopper,count(*) n FROM bazaar.cod_orders
      WHERE shopper IS NOT NULL AND status<>'Cancelled' GROUP BY shopper) AS customers`);
  if(!PERMISSIONS.VIEW_CUSTOMERS_FULL.includes(role))return {anonymised:true,stats,customers:[]};
  const {rows}=await db.query(`
    SELECT left(p.name,1) AS name,right(p.phone,4) AS phone,count(o.id)::int AS "ordersCount",
      coalesce(sum(o.total_paise),0) AS amount
    FROM bazaar.shoppers s LEFT JOIN bazaar.shopper_profiles p ON p.shopper=s.id
    LEFT JOIN bazaar.cod_orders o ON o.shopper=s.id AND o.status<>'Cancelled'
    GROUP BY s.id,p.name,p.phone ORDER BY count(o.id) DESC,s.id LIMIT 51 OFFSET $1`,[(page-1)*50]);
  const finance=PERMISSIONS.VIEW_REVENUE.includes(role);
  return {anonymised:false,stats,registered:true,page,hasNext:rows.length>50,customers:rows.slice(0,50).map(({amount,...row})=>({
    ...row,totalSpent:finance?Number(amount)/100:null
  }))};
}
