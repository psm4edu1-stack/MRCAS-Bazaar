import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {apiRequest} from '../../services/apiClient';
import {useStore} from '../../context/StoreContext';
import './Reviews.css';

function Stars({value,choose}){
  return <span className="rating-stars" role={choose?'group':'img'} aria-label={choose?'Choose rating':value+' out of 5'}>
    {[1,2,3,4,5].map(n=>choose?
      <button type="button" key={n} aria-pressed={n===value} aria-label={n+' stars'} onClick={()=>choose(n)}>{n<=value?'★':'☆'}</button>:
      <span key={n}>{n<=value?'★':'☆'}</span>)}
  </span>;
}
function Editor({item,reload}){
  const [rating,choose]=useState(item.rating||0);
  const [body,setBody]=useState(item.body||'');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function save(method){
    if(method==='DELETE'&&!window.confirm('Delete your review?'))return;
    setBusy(true);
    try{
      await apiRequest('/customer/reviews',{method,body:JSON.stringify({product:item.product,
        ...(method==='DELETE'?{}:{rating,body})})});
      reload();
    }catch(e){setMessage(e.message)}finally{setBusy(false)}
  }
  return <form onSubmit={e=>{e.preventDefault();save(item.id?'PATCH':'POST')}}>
    <p>Verified Purchase · {item.status||'Eligible to review'}</p>
    <Stars value={rating} choose={choose}/>
    <label>Review (optional, omit personal details)
      <textarea maxLength={1000} value={body} onChange={e=>setBody(e.target.value)}/>
    </label>
    <button disabled={!rating||busy}>{item.id?'Save changes':'Submit for moderation'}</button>
    {item.id&&<button disabled={busy} type="button" onClick={()=>save('DELETE')}>Delete review</button>}
    <p role="status">{message}</p>
  </form>;
}
export function MyReviews({product,onChange}){
  const {user,products}=useStore();
  const [items,setItems]=useState(null);
  const [version,bump]=useState(0);
  useEffect(()=>{
    let active=true;
    if(user)apiRequest('/customer/reviews').then(r=>{if(active)setItems(r.items)})
      .catch(()=>{if(active)setItems(false)});
    return ()=>{active=false};
  },[user?.id,version]);
  if(!user)return null;
  const matching=items&&items.filter(i=>!product||i.product===String(product));
  if(product&&!matching?.length)return null;
  return <section className="review-box">
    {!product&&<h2>My Reviews</h2>}
    {items===false?'Reviews are currently unavailable.':!items?'Loading…':!matching.length?'No eligible delivered purchases yet.':
      matching.map(item=>{
        const slug=products.find(p=>String(p.id)===item.product)?.slug;
        return <article key={item.product}>
          {!product&&(slug?<Link to={'/product/'+slug}>{item.name}</Link>:item.name)}
          <Editor key={version} item={item} reload={()=>{bump(n=>n+1);onChange?.()}}/>
        </article>
      })}
  </section>;
}
export default function Reviews({product}){
  const [sort,setSort]=useState('latest'),[stars,setStars]=useState(0),[page,setPage]=useState(0);
  const [data,setData]=useState(null),[version,bump]=useState(0);
  useEffect(()=>{
    let active=true;
    setData(null);
    apiRequest('/reviews?'+new URLSearchParams({id:product,sort,stars,page}))
      .then(r=>{if(active)setData(r)}).catch(()=>{if(active)setData({enabled:false})});
    return ()=>{active=false};
  },[product,sort,stars,page,version]);
  const counts=data?.counts||[];
  const n=counts.reduce((a,b)=>a+b,0);
  return <section className="review-box">
    <h2>Customer Ratings &amp; Reviews</h2>
    {!data?'Loading…':!data.enabled?'Reviews are currently unavailable.':<>
      {!n?<p>No published ratings yet.</p>:<>
        <strong>★ {(counts.reduce((a,b,i)=>a+b*(i+1),0)/n).toFixed(1)} / 5 · {n} published</strong>
        {[5,4,3,2,1].map(i=><div key={i}>{i} ★ <meter max={n} value={counts[i-1]}/> {counts[i-1]}</div>)}
        <select aria-label="Filter ratings" value={stars} onChange={e=>{setStars(+e.target.value);setPage(0)}}>
          <option value="0">All ratings</option>{[5,4,3,2,1].map(i=><option key={i} value={i}>{i} stars</option>)}
        </select>
        <select aria-label="Sort reviews" value={sort} onChange={e=>{setSort(e.target.value);setPage(0)}}>
          <option value="latest">Newest</option><option value="highest">Highest</option><option value="lowest">Lowest</option>
        </select>
        {!data.rows.length&&<p>No matching reviews.</p>}
        {data.rows.map((r,i)=><article key={i}><Stars value={r.rating}/> · Verified Purchase<p>{r.body}</p></article>)}
        {page>0&&<button onClick={()=>setPage(page-1)}>Previous</button>}
        {(page+1)*10<(stars?counts[stars-1]:n)&&<button onClick={()=>setPage(page+1)}>Next</button>}
      </>}
      <MyReviews product={product} onChange={()=>{setPage(0);bump(n=>n+1)}}/>
    </>}
  </section>;
}
