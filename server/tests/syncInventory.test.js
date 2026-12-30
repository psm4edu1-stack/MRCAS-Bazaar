import {it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {syncInventory} from '../src/scripts/syncInventory.mjs';

it('syncs catalogue metadata through the restricted role without overwriting stock',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`CREATE ROLE bazaar_runtime; CREATE ROLE bazaar_owner;
      CREATE ROLE bazaar_catalog_sync; CREATE ROLE bazaar_admin_stock;`);
    for(const name of ['base','payments','inventory_sync']){
      await db.exec(readFileSync(new URL('../sql/'+name+'.sql',import.meta.url),'utf8'));
    }
    await db.exec(`CREATE TABLE public.categories(id integer, is_active boolean, slug text);
      CREATE TABLE public.products(id text PRIMARY KEY,category_id int,name text,stock_qty int,price numeric(10,2),
        offer_enabled boolean,offer_price numeric(10,2),offer_start_date date,offer_end_date date,
        status text,product_type text,deleted_at timestamptz,sizes jsonb,colours jsonb);
      INSERT INTO public.categories VALUES (1,true,'bags');
      INSERT INTO public.products VALUES ('sku',1,'Test',10,200.01,true,150,'2000-01-01','2099-01-01',
        'active','ready',null,'["M"]','["Red","Blue"]');
      INSERT INTO bazaar.inventory(product,stock,price_paise,name,active) VALUES ('removed',4,100,'Missing',true);
      GRANT SELECT ON public.categories,public.products TO bazaar_catalog_sync;
      GRANT SELECT(product) ON bazaar.inventory TO bazaar_catalog_sync;`);
    const sync=async (apply=true,expectedProducts=1)=>{
      await db.exec('SET ROLE bazaar_catalog_sync');
      try { return await syncInventory(db,{apply,expectedProducts}); }
      finally { await db.exec('RESET ROLE'); }
    };
    const item=async id=>(await db.query('SELECT * FROM bazaar.inventory WHERE product=$1',[id])).rows[0];
    await expect(syncInventory(db,{expectedProducts:1})).rejects.toThrow('Dedicated sync role');
    await expect(sync(true,2)).rejects.toThrow('Catalogue count');
    expect(await sync(false)).toEqual({source:1,missingFromSource:1,applied:false});
    expect(await item('sku')).toBeUndefined();
    expect((await item('removed')).active).toBe(true);
    await sync();
    expect(await item('sku')).toMatchObject({stock:10,price_paise:15000,active:true,sizes:['M'],colours:['Red','Blue']});
    expect(await item('removed')).toMatchObject({stock:4,active:false});
    await db.exec("UPDATE public.products SET stock_qty=99,offer_end_date='2001-01-01'");
    await sync();
    expect(await item('sku')).toMatchObject({stock:10,price_paise:20001,active:true});
    await db.exec("UPDATE public.categories SET is_active=false");
    await sync();
    expect((await item('sku')).active).toBe(false);
    await db.exec("UPDATE public.categories SET is_active=true; UPDATE public.products SET deleted_at=now()");
    await sync();
    expect((await item('sku')).active).toBe(false);
    await db.exec("UPDATE public.products SET deleted_at=null,sizes='[{}]'");
    await expect(sync()).rejects.toThrow('Incomplete catalogue');
    expect((await item('sku')).active).toBe(false);
  } finally { await db.close(); }
},120000);
