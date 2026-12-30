export const steps = [
  ['Choose your products','Browse available products and select your favourites.'],
  ['Add to Cart','Select quantities and review your items.'],
  ['Delivery details','Provide the required delivery information during checkout.'],
  ['Cash on Delivery','Pay when your order is delivered.']
];

export const prompts = ['Find gifts under ₹200','Show me jewellery','What offers are available?',
  'Suggest products for a celebration','Explore styling services','How do I place an order?',
  'What payment methods are available?','How can I contact MRCAS Bazaar?'];

export function listed(p) {
  return p.status === 'active' && !['custom','service'].includes(p.type) &&
    !['custom-order','services'].includes(p.categorySlug);
}

// The server computes the active, non-stacking price and the exclusive expiry.
export function deal(p, now=Date.now()) {
  return listed(p) && Number.isFinite(p.originalPrice) && Number.isFinite(p.price) &&
    p.originalPrice > p.price && p.price >= 0 && Number.isFinite(p.offerEndsAt) &&
    p.offerEndsAt > now && p.offer?.enabled !== false;
}
export function sellingPrice(p) {
  return p.offerEndsAt && !deal(p) && Number.isFinite(p.originalPrice) ? p.originalPrice : p.price;
}
function validLine(p) {
  const price=sellingPrice(p), unit=Math.round(price*100);
  return listed(p) && !p.readOnly && p.id && p.name && p.slug && price===unit/100 &&
    Number.isSafeInteger(unit) && unit>0 && Number.isSafeInteger(p.qty) && p.qty>=1 && p.qty<=50 &&
    Number.isSafeInteger(p.stockQty) && p.qty<=p.stockQty &&
    (p.sizes?.length ? p.sizes.includes(p.selectedSize) : !p.selectedSize) &&
    (p.colours?.length ? p.colours.includes(p.selectedColour) : !p.selectedColour);
}

// Selection never mutates the persisted cart. Reserve stock only after server validation.
export function cartSelection(cart, excluded) {
  const eligible=new Set(), selected=[], counts=new Map();
  let subtotal=0;
  for (const item of cart) {
    if (!item.cartKey || item.id!==item.productId || !validLine(item)) continue;
    eligible.add(item.cartKey);
    if (excluded.has(item.cartKey)) continue;
    const price=sellingPrice(item);
    const count=(counts.get(item.id)||0)+item.qty;
    counts.set(item.id,count);
    selected.push({...item,price});
    subtotal+=Math.round(price*100)*item.qty;
  }
  const conflict=selected.some(p=>counts.get(p.id)>p.stockQty);
  const error=!selected.length ? 'Select at least one available product to continue.' :
    conflict ? 'Not enough stock across selected variants. Reduce the quantity or deselect an item.' :
    !Number.isSafeInteger(subtotal) ? 'Check selected quantities and prices.' : '';
  return {eligible,selected,subtotal:Number.isSafeInteger(subtotal)?subtotal/100:0,error};
}

export function draft(items, money) {
  const counts=new Map();
  let subtotal=0;
  const lines=['Hello MRCAS Bazaar!', '', 'I would like to order the following products:'];
  for (const p of items) {
    const count=(counts.get(p.id)||0)+p.qty;
    counts.set(p.id,count);
    const unit=Math.round(sellingPrice(p)*100);
    if (!validLine(p) || count>p.stockQty) return '';
    subtotal+=unit*p.qty;
    const options=[p.selectedSize,p.selectedColour].filter(Boolean).join(', ');
    lines.push('',p.name+(options?' — '+options:''),'Qty '+p.qty+' × '+money(unit/100)+' = '+money(unit*p.qty/100));
  }
  if (!subtotal || !Number.isSafeInteger(subtotal)) return '';
  return [...lines,'','Product subtotal: '+money(subtotal/100),'Delivery method: Home delivery',
    'Payment method: Cash on Delivery (COD)','Delivery charges: Pending approval',
    'Final payable amount: Pending approval','Please confirm availability, delivery charges and order details.'].join('\n');
}

export function answer(input, products, previous={}) {
  const q=input.toLowerCase().trim();
  const info=(text,path,label)=>({text,path,label});
  if (/custom|personali[sz]|bespoke/.test(q)) return info('Customized products are not currently offered. Browse the available collection.','/shop','Shop');
  if (/contact|phone|email|reach you/.test(q)) return info('Use the college contact page and ask for the Bazaar team. Do not share private information here.','/contact','College contacts');
  if (/payment|cod\b|delivery|shipping|upi|cash/.test(q)) return info('Home delivery only, with cash due on delivery. Charges and the final amount await approval. No payment is due in this preview.');
  if (/service|appointment|book|mehendi|henna|nail|saree|hair/.test(q)) return info('Explore Mehendi, Nail Art, Hair-do or Saree Pre-pleating. Choose Explore to preview the three steps. No appointment is reserved.','/services','Explore services');
  if (/wishlist|save item/.test(q)) return info('Use the heart on a product to save or remove it.','/wishlist','Wishlist');
  if (/order|whatsapp|checkout|cart/.test(q)) return info('Choose products, select quantities and review your cart. Delivery details and cash collection apply when ordering opens. WhatsApp shows a draft only.','/cart','Review cart');
  if (/search|filter|categor/.test(q) && !/decor|accessor/.test(q)) return info('In Shop, combine search with a category, price limit and availability. Use Clear Filters to start again.','/shop','Shop');
  if (/who|what is mrcas|faq|maker/.test(q)) return info('MRCAS students make the products and offer styling services.','/#questions','Frequently asked questions');
  const amount=q.match(/(?:under|below|within|up to|budget|less than|₹|rs\.?)\s*(?:₹|rs\.?)?\s*([\d,]+)/);
  const terms=q.replace(/decorations?|décor/g,'decor').split(/[^a-z]+/).filter(t=>t.length>2 &&
    !'the for and are gift gifts products show find under below within budget available what any only less than have please with suggest celebration offer offers deals sale discounts'.split(' ').includes(t));
  const follow=!terms.length && !!amount;
  const context={terms:follow?previous.terms||[]:terms,offers:/offer|deal|sale|discount/.test(q)||follow&&previous.offers,
    occasion:/celebrat|wedding|party|festiv/.test(q)||follow&&previous.occasion};
  const limit=amount?Number(amount[1].replaceAll(',','')):Infinity;
  if (!terms.length && !amount && !context.offers && !context.occasion && !/gift|products/.test(q))
    return info('Try a product name, category or budget, or ask the college team.','/contact','Contact');
  const matches=products.filter(p=>listed(p)&&p.stockQty>0&&(!context.offers||deal(p))&&
    (/under|below|less than/.test(q)?sellingPrice(p)<limit:sellingPrice(p)<=limit))
    .map(p=>{
      const name=p.name.toLowerCase();
      const details=[name,p.category,p.subcategory,p.material,p.shortDescription,...(p.colours||[])].join(' ').toLowerCase();
      let score=context.terms.reduce((n,t)=>n+(name.includes(t)?3:details.includes(t)?1:0),0);
      if(context.occasion && /jewell|bracelet|earring|necklace|ring/.test(name))score+=2;
      return {p,score};
    }).filter(x=>!context.terms.length||x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.p.id);
  return {context,ids:matches,text:matches.length?'Here are some available options.':context.offers?
    'No matching active offers right now.':'No matching items in stock. Try another name or budget.'};
}
