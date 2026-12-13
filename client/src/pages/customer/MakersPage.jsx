import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, Building2, Sparkles, Users } from 'lucide-react';
import { DEPARTMENTS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import SmartImage from '../../components/common/SmartImage';

export default function MakersPage() {
  const { makers, products } = useStore();
  const consentedMakers = makers.filter((m) => m.consentGiven !== false);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-14">
      {/* Page Title */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-800 bg-navy-50 px-3 py-1 rounded-full border border-navy-100">
            <Users className="h-3.5 w-3.5" /> About MRCAS Bazaar
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-navy-950 leading-tight">
            Made by students. Run by students.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            MRCAS Bazaar is the official student-run online marketplace of Manikam Ramaswami College
            of Arts &amp; Science, Madurai—connecting student craftsmanship, photography, software
            engineering, and digital marketing with real customers.
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-sm">
            <SmartImage
              src="/images/hero-craft.svg"
              alt="MRCAS Bazaar student craft collection"
              className="w-full h-60 sm:h-72 object-cover"
            />
          </div>
        </div>
      </section>

      {/* A. MEET THE MAKERS */}
      <section aria-labelledby="meet-makers-heading" className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="meet-makers-heading" className="text-2xl sm:text-3xl font-bold text-navy-950">
              Meet the Makers
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Four academic departments collaborate end-to-end to run MRCAS Bazaar as a live campus
              enterprise.
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
            Sample Student Profiles (Demonstration Content)
          </span>
        </div>

        {/* Four Participating Departments */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DEPARTMENTS.map((dept) => (
            <div
              key={dept.code}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 shadow-xs"
            >
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-navy-800 bg-navy-50 px-2.5 py-0.5 rounded-full">
                {dept.role}
              </span>
              <h3 className="font-bold text-base text-navy-950">{dept.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{dept.description}</p>
            </div>
          ))}
        </div>

        {/* Student Maker Profile Cards */}
        <div className="space-y-4">
          <h3 className="text-lg sm:text-xl font-bold text-navy-950">Student Makers &amp; Leads</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {consentedMakers.map((maker) => {
              const initials = maker.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('');
              const createdItems = products.filter((p) => p.makerName === maker.name);

              return (
                <div
                  key={maker.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 text-center flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
                >
                  <div className="space-y-3">
                    {maker.photoUrl ? (
                      <img
                        src={maker.photoUrl}
                        alt={maker.name}
                        className="h-20 w-20 rounded-full mx-auto object-cover border border-slate-200"
                      />
                    ) : (
                      <div
                        className={`h-20 w-20 rounded-full mx-auto text-white flex items-center justify-center text-xl font-bold shadow-xs ${maker.avatarBg || 'bg-navy-800'}`}
                        aria-label={`${maker.name} profile avatar`}
                      >
                        {initials}
                      </div>
                    )}
                    <div>
                      <h4 className="font-bold text-base text-navy-950">{maker.name}</h4>
                      <p className="text-xs font-semibold text-navy-800 mt-0.5">
                        {maker.department} &bull; {maker.year}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{maker.bio}</p>
                    {createdItems.length > 0 && (
                      <p className="text-[11px] text-slate-500">
                        Creations: {createdItems.map((c) => c.name).slice(0, 2).join(', ')}
                      </p>
                    )}
                  </div>

                  {maker.department === 'CDFT' ? (
                    <Link
                      to={`/shop?maker=${maker.id}`}
                      className="inline-flex items-center justify-center gap-1 text-xs font-semibold text-navy-800 hover:underline pt-2 border-t border-slate-100"
                    >
                      View their work ({createdItems.length}) <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <span className="text-xs font-medium text-slate-500 pt-2 border-t border-slate-100">
                      {maker.specialty}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* B. ABOUT OUR INSTITUTION */}
      <section
        aria-labelledby="institution-heading"
        className="bg-navy-900 text-white rounded-3xl p-6 sm:p-10 space-y-8 shadow-sm"
      >
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Building2 className="h-4 w-4" /> About Our Institution
          </div>
          <h2 id="institution-heading" className="text-2xl sm:text-3xl font-bold">
            Manikam Ramaswami College of Arts &amp; Science, Madurai
          </h2>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            Located at Pamban Swamy Nagar, Thiruparankundram, Madurai (affiliated to Madurai Kamaraj
            University), Manikam Ramaswami College of Arts &amp; Science champions experiential,
            industry-ready education under its motto &ldquo;Inspire &bull; Lead &bull; Excel&rdquo;.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-2">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <h3 className="font-bold text-base">Student Creativity &amp; Entrepreneurship</h3>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Students transform studio skills into real handmade products and earn directly from
              their craft—building confidence, pricing awareness, and entrepreneurial independence
              before graduation.
            </p>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-2">
            <BookOpen className="h-5 w-5 text-sky-300" />
            <h3 className="font-bold text-base">Practical Business Learning</h3>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Every order, custom design brief, and event booking gives students hands-on practice
              in quality assurance, client communication, fulfilment timelines, and portfolio
              building.
            </p>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-2xl p-5 space-y-2">
            <Award className="h-5 w-5 text-emerald-300" />
            <h3 className="font-bold text-base">Collaboration Between Departments</h3>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              By uniting Costume Designing &amp; Fashion Technology, Visual Communication, Computer
              Science, and BBA Digital Marketing, MRCAS Bazaar models real-world multidisciplinary
              teamwork.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
