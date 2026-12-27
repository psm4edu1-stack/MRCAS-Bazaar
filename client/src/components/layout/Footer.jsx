import {useStore} from '../../context/StoreContext';
﻿import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';

export default function Footer() {
  const {dataMode}=useStore();
  const phone=import.meta.env.VITE_CONTACT_PHONE;
  return (
    <footer className="bg-deep-navy text-ivory pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <div className="inline-flex rounded-sm bg-porcelain p-3.5">
            <img
              src="/brand/mrcas-bazaar-logo-full.png"
              alt="MRCAS Bazaar - From the House of Manikam Ramaswami College of Arts and Science"
              className="h-14 sm:h-16 w-auto object-contain"
              loading="lazy"
              decoding="async"
            />
          </div>
          <p className="text-sm leading-relaxed text-ivory max-w-xs">
            A curated student marketplace celebrating handmade craft, creativity, and entrepreneurship from Madurai.
          </p>
          <p className="text-xs text-ivory flex items-start gap-2">
            <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-crimson-tint" />
            Pamban Swamy Nagar, Thiruparankundram, Madurai 625005
          </p>
        </div>

        <div className="space-y-3">
          <h4 className="text-white font-medium text-2xl">Contact</h4><Link to="/contact">College enquiries</Link> &middot; <Link to="/policies">Policies</Link>
          <ul className="space-y-2.5 text-sm">
            {phone && <li className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-crimson-tint shrink-0" />
              <a href={"tel:"+phone}>{phone}</a>
            </li>}
            <li className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-crimson-tint shrink-0" />
              <a href="mailto:info@mrcas.edu.in">info@mrcas.edu.in</a>
            </li>
            <li className="text-xs text-ivory pt-1 leading-relaxed">
              <Link to="/#questions">FAQs</Link> &middot; <Link to="/#ordering">How to order</Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="text-white font-medium text-2xl">Explore</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/" className="hover:text-champagne transition-colors">Home</Link></li>
            <li><Link to="/shop" className="hover:text-champagne transition-colors">Shop Collection</Link></li>
            <li><Link to="/services" className="hover:text-champagne transition-colors">Services</Link></li>
            <li><Link to="/custom-order" className="hover:text-champagne transition-colors">Custom Order</Link></li>
            <li><Link to="/about" className="hover:text-champagne transition-colors">About &amp; Makers</Link></li>
            <li>{dataMode==="demo_store" && <Link to="/track-order" className="hover:text-champagne transition-colors">Track Order</Link>}</li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="text-white font-medium text-2xl">The Institution</h4>
          <p className="text-sm text-ivory leading-relaxed">
            From the House of Manikam Ramaswami College of Arts and Science.
          </p>
          <ul className="space-y-1.5 text-xs text-ivory leading-relaxed">
            <li>Costume Designing &amp; Fashion Technology</li>
            <li>Visual Communication</li>
            <li>Computer Science</li>
            <li>BBA Digital Marketing</li>
          </ul>
          <a
            href="https://mrcas.edu.in"
            target="_blank"
            rel="noreferrer"
            className="inline-block pt-1 text-xs font-semibold text-ivory underline underline-offset-4 decoration-ice/70 hover:text-crimson-tint transition-colors"
          >
            Visit mrcas.edu.in
          </a>
        </div>
      </div>

      <div className="border-t border-gold/40 py-5 px-4 md:px-36 text-center text-xs text-ivory tracking-wide">
        &copy; {new Date().getFullYear()} MRCAS Bazaar &bull; Manikam Ramaswami College of Arts &amp; Science, Madurai
      </div>
    </footer>
  );
}
