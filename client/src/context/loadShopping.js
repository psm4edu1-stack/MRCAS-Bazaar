export async function loadShopping(client, id, isCurrent) {
  const table = client.from('customer_shopping');
  const { data, error } = await table.select('cart,wishlist').eq('customer_id', id).maybeSingle();
  if (error) throw error;
  if (!isCurrent()) return;
  if (!data) {
    // A concurrent first visit may already have created this row.
    const created = await table.upsert({ customer_id: id }, { onConflict: 'customer_id', ignoreDuplicates: true });
    if (created.error) throw created.error;
    if (!isCurrent()) return;
    const row = await table.select('cart,wishlist').eq('customer_id', id).single();
    if (row.error) throw row.error;
    return row.data;
  } else {
    return data;
  }
}
