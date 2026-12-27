import {Link} from 'react-router-dom';
import {useStore} from '../../context/StoreContext';

function MakerProfile({maker,products}){
  return <article>
    {maker.photoUrl && <img src={maker.photoUrl} loading="lazy" width="180" alt={maker.name}/>}
    <h3>{maker.name}</h3>
    {maker.department && <p>{maker.department}</p>}
    {maker.bio && <p>{maker.bio}</p>}
    {products.filter(p=>p.makerId===maker.id).map(p=><Link key={p.id} to={'/product/'+p.slug}>{p.name}</Link>)}
  </article>;
}

export default function MakersPage(){
  const {makers,products,categories}=useStore();
  const available=products.filter(p=>p.status==='active' && p.type!=='service' && (p.type!=='ready'||p.stockQty>0));
  const approved=makers.filter(m=>m.consentGiven===true && m.approved===true && m.status!=='archived');
  return <div className="customer-space">
    <h1>Meet the Makers</h1>
    <p>Students at Manikam Ramaswami College of Arts &amp; Science bring their handmade work to MRCAS Bazaar.</p>
    <section><h2>Learning through entrepreneurship</h2>
      <p>Choosing materials, presenting a finished piece and responding to customer requests are all part of running a marketplace. Students can practise those skills while sharing their craft with the community.</p>
      <div className="request-grid">{categories.map(category=>{
        const item=available.find(p=>p.categorySlug===category.slug);
        return item && <article key={category.id}>
          <Link to={'/product/'+item.slug}><img loading="lazy" className="maker-work" src={item.image||item.images?.[0]?.url} alt={item.name}/>{item.name}</Link>
          <Link to={'/shop/'+category.slug}>Explore {category.name}</Link>
        </article>;
      })}</div>
    </section>
    {approved.map(m=><MakerProfile key={m.id} maker={m} products={available}/>)}
    <Link to="/services">Explore student styling services</Link>
  </div>;
}
