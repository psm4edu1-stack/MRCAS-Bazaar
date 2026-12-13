import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-navy-900 text-slate-300 mt-10 pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* 1. Branding & College Info */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-navy-700 text-white flex items-center justify-center font-bold text-xs">
              MB
            </div>
            <h3 className="text-white font-bold text-base">MRCAS Bazaar</h3>
          </div>
          <p className="text-sm leading-relaxed text-slate-300">
            Student enterprise of{' '}
            <strong className="text-white font-medium">
              Manikam Ramaswami College of Arts &amp; Science
            </strong>
            , Madurai.
          </p>
          <p className="text-xs text-slate-400 flex items-start gap-2">
            <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-navy-100" />
            Pamban Swamy Nagar, Thiruparankundram, Madurai 625005
          </p>
        </div>

        {/* 2. Contact Details */}
        <div className="space-y-3">
          <h4 className="text-white font-semibold text-sm">Contact Details</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-navy-100 shrink-0" />
              <span>+91 90000 00000 (CDFT Desk)</span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-navy-100 shrink-0" />
              <span>bazaar@mrcas.edu.in</span>
            </li>
            <li className="text-xs text-slate-400 pt-1">
              Campus Pick-up Hours: Mon – Sat, 9:30 AM – 4:00 PM
            </li>
          </ul>
        </div>

        {/* 3. Useful Links */}
        <div className="space-y-3">
          <h4 className="text-white font-semibold text-sm">Useful Links</h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/" className="hover:text-white transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/shop" className="hover:text-white transition-colors">
                Products
              </Link>
            </li>
            <li>
              <Link to="/services" className="hover:text-white transition-colors">
                Services
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-white transition-colors">
                About
              </Link>
            </li>
            <li>
              <Link to="/track-order" className="hover:text-white transition-colors">
                Track Order
              </Link>
            </li>
          </ul>
        </div>

        {/* 4. Departments */}
        <div className="space-y-3">
          <h4 className="text-white font-semibold text-sm">Partner Departments</h4>
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li>Costume Designing &amp; Fashion Technology</li>
            <li>Visual Communication</li>
            <li>Computer Science</li>
            <li>BBA Digital Marketing</li>
          </ul>
          <a
            href="https://mrcas.edu.in"
            target="_blank"
            rel="noreferrer"
            className="inline-block pt-1 text-xs font-semibold text-white underline underline-offset-4 hover:text-navy-100"
          >
            Visit mrcas.edu.in
          </a>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 px-4 text-center text-xs text-slate-400">
        &copy; {new Date().getFullYear()} MRCAS Bazaar &bull; Manikam Ramaswami College of Arts
        &amp; Science, Madurai &bull; Demo Prototype Mode
      </div>
    </footer>
  );
}
