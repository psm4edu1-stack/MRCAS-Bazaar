const status = document.querySelector('[role=status]');
const currency = new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR' });
try {
  const response = await fetch('/api/v1/storefront');
  const data = await response.json();
  if (!response.ok || !data.readOnly) throw Error(data.message);
  for (const item of data.products) {
    const card = document.createElement('article');
    if (item.image) {
      const img = new Image();
      img.loading = 'lazy';
      img.alt = item.alt || item.name;
      img.src = item.image;
      card.append(img);
    }
    for (const [tag, value] of [['small',item.category],['h2',item.name],
      ['strong',currency.format(item.price)],['p',item.description]]) {
      const el = document.createElement(tag);
      el.textContent = value;
      card.append(el);
    }
    document.querySelector('main').append(card);
  }
  status.textContent = data.products.length ? 'Published products (' + data.products.length + ')' :
    'Connected. No published products visible.';
} catch (error) {
  status.textContent = error.message || 'Unable to load catalogue.';
}
