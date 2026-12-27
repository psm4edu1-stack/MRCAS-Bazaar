import {Link} from 'react-router-dom';

export const topics=[
  ['delivery','Delivery and Pickup'],['returns','Returns and Refunds'],
  ['privacy','Privacy Policy'],['terms','Terms and Conditions']
];
export function ContactPage(){
  return <div className="customer-space" id="contact">
    <h1>Contact MRCAS</h1>
    <section><h2>College enquiries</h2>
      <p>Manikam Ramaswami College of Arts &amp; Science<br/>Pamban Swamy Nagar, Thiruparankundram, Madurai 625005, Tamil Nadu, India</p>
      <a href="tel:+919363486088">+91 93634 86088</a><br/>
      <a href="mailto:info@mrcas.edu.in">info@mrcas.edu.in</a><br/>
      <a href="https://mrcas.edu.in/contact-mrcas/" rel="noopener noreferrer" target="_blank">Official college contact page</a>
    </section>
    <p>These are general college contacts. Ask for the Bazaar team for marketplace enquiries. Do not send orders, passwords or payment details to these contacts.</p>
    <p>Website contact submissions are unavailable.</p>
    <Link to="/policies">Marketplace policies</Link>
  </div>;
}

export function PoliciesPage(){
  return <div className="customer-space">
    <h1>Marketplace policies</h1>
    <p>Approved marketplace policies are not yet available here.</p>
    {topics.map(([key,title])=><details key={key}><summary>{title}</summary>
      <p>No approved text has been published for this topic.</p></details>)}
    <Link to="/contact">College enquiries</Link>
  </div>;
}
