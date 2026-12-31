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
  const departments = [
    ['Costume Designing & Fashion Technology','The Creative Makers','Students design clothing and accessories, make each piece by hand and check the finishing. Their craft extends to styling, from mehendi to saree pre-pleating.'],
    ['Visual Communication','The Visual Storytellers','Through product photography and video, students show the texture of a stitch, the scale of a piece and the work behind it.'],
    ['Computer Science','The Technology Innovators','Students build and maintain the storefront, connect the catalogue to the backend and keep the digital infrastructure running.'],
    ['BBA Digital Marketing','The Brand Builders','Students help people discover the work through search engine optimisation, social media and digital campaigns. They also answer customer enquiries.'],
  ];
  return <div className="customer-space makers-story">
    <header>
      <small>STUDENT-MADE. COMMUNITY-INSPIRED.</small>
      <h1>Meet the Makers</h1>
      <h2>Celebrating Student Talent, Creativity and Innovation</h2>
      <p>Behind every creation is a student with a vision, a passion and a story. At Manikam Ramaswami College of Arts &amp; Science, four departments bring a handmade piece from the worktable to your doorstep.</p>
    </header>
    <section className="maker-teams" aria-label="Participating departments">
      {departments.map(([name,role,work])=><article key={name}>
        <small>{name}</small><h3>{role}</h3><p>{work}</p>
      </article>)}
    </section>
    <section><h2>From the student worktable</h2>
      <p>Look closely at the colours, materials and finishing in these student creations. Each product page brings together the maker's design, the photographer's eye and the teams who present it online.</p>
      <div className="request-grid">{categories.map(category=>{
        const item=available.find(p=>p.categorySlug===category.slug);
        return item && <article key={category.id}>
          <Link to={'/product/'+item.slug}><img loading="lazy" className="maker-work" src={item.image||item.images?.[0]?.url} alt={item.name}/>{item.name}</Link>
          <Link to={'/shop/'+category.slug}>Explore {category.name}</Link>
        </article>;
      })}</div>
    </section>
    {approved.map(m=><MakerProfile key={m.id} maker={m} products={available}/>)}
    <section><h2>More Than a Marketplace</h2>
      <p>Choosing materials, checking quality and responding to real customer questions give students a chance to practise entrepreneurship. Working across departments helps them build professional portfolios and share what they learn with the college community.</p>
    </section>
    <Link to="/services">Explore student styling services</Link>
  </div>;
}
