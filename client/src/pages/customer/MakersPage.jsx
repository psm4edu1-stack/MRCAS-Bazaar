import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, Building2, Sparkles } from 'lucide-react';
import { DEPARTMENTS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import SmartImage from '../../components/common/SmartImage';

export default function MakersPage() {
  const { makers, products, dataMode } = useStore();
  const consentedMakers = makers.filter((m) => m.consentGiven === true && m.approved === true);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-14">
      {/* Page Title */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-4">
          <p className="eyebrow">About MRCAS Bazaar</p>
          <h2 className="text-3xl sm:text-4xl font-semibold text-midnight leading-tight">
            Made by students. Run by students.
          </h2>
          <p className="text-sm sm:text-base text-charcoal leading-relaxed">
            MRCAS Bazaar is the official student-run online marketplace of Manikam Ramaswami College
            of Arts &amp; Science, Madurai—connecting student craftsmanship, photography, software
            engineering, and digital marketing with real customers.
          </p>
          <p className="max-w-xl leading-relaxed">Our purpose is to give student makers a place to share their work, meet customers and learn how to turn a creative idea into a small enterprise.</p>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-3xl overflow-hidden border border-sand bg-porcelain shadow-sm">
            <SmartImage
              src="/images/hero/pearl-waist-chain.jpg"
              alt="Hand-strung pearl waist chain displayed on a dress form"
              className="w-full aspect-[3/2] object-contain"
            />
          </div>
        </div>
      </section>

      {/* A. MEET THE MAKERS */}
      <section aria-labelledby="meet-makers-heading" className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="meet-makers-heading" className="text-2xl sm:text-3xl font-semibold text-midnight">
              Meet the Makers
            </h2>
            <p className="text-sm text-charcoal mt-1">
              Four academic departments collaborate end-to-end to run MRCAS Bazaar as a live campus
              enterprise.
            </p>
          </div>
          {dataMode === 'demo_store' && <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
            Sample Student Profiles (Demonstration Content)
          </span>}
        </div>

        {/* Four Participating Departments */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DEPARTMENTS.map((dept) => (
            <div
              key={dept.code}
              className="border-t border-gold py-5 space-y-2"
            >
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-midnight bg-ivory px-2.5 py-0.5 rounded-full">
                {dept.role}
              </span>
              <h3 className="font-semibold text-base text-midnight">{dept.title}</h3>
              <p className="text-sm text-charcoal leading-relaxed">{dept.description}</p>
            </div>
          ))}
        </div>

        {/* Student Maker Profile Cards */}
        {consentedMakers.length > 0 && <div className="space-y-4">
          <h3 className="text-lg sm:text-xl font-semibold text-midnight">Student Makers &amp; Leads</h3>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-5">
            {consentedMakers.map((maker) => {
              const initials = maker.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('');
              const createdItems = products.filter((p) => p.makerId === maker.id && p.status === 'active' && p.categorySlug !== 'services');

              return (
                <div
                  key={maker.id}
                  className="bg-porcelain border border-sand rounded-2xl p-5 text-center flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
                >
                  <div className="space-y-3">
                    {maker.photoUrl ? (
                      <img
                        src={maker.photoUrl}
                        alt={maker.name}
                        className="h-20 w-20 rounded-full mx-auto object-cover border border-sand"
                      />
                    ) : (
                      <div
                        className={`h-20 w-20 rounded-full mx-auto text-white flex items-center justify-center text-xl font-semibold shadow-xs bg-midnight`}
                        aria-label={`${maker.name} profile avatar`}
                      >
                        {initials}
                      </div>
                    )}
                    <div>
                      <h4 className="font-semibold text-2xl text-midnight">{maker.name}</h4>
                      <p className="text-xs font-semibold text-midnight mt-0.5">
                        {maker.department} &bull; {maker.year}
                      </p>
                    </div>
                    <p className="text-sm text-charcoal leading-relaxed">{maker.bio}</p>
                    {createdItems.length > 0 && (
                      <div className="flex flex-wrap justify-center gap-3">
                        {createdItems.slice(0, 3).map(item => (
                          <Link key={item.id} to={`/product/${item.slug}`} title={item.name} aria-label={item.name}
                            className="size-16 rounded-lg border border-sand bg-ivory hover:border-gold">
                            <SmartImage src={item.image} alt={item.name} className="size-full object-contain" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {createdItems.length > 0 ? (
                    <Link
                      to={`/shop?q=${encodeURIComponent(maker.name)}`}
                      className="inline-flex items-center justify-center gap-1 text-xs font-semibold text-midnight hover:underline pt-2 border-t border-sand"
                    >
                      View their work ({createdItems.length}) <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <span className="text-xs font-medium text-charcoal pt-2 border-t border-sand">
                      {maker.specialty}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>}
      </section>

      {/* B. ABOUT OUR INSTITUTION */}
      <section
        aria-labelledby="institution-heading"
        className="bg-midnight text-white rounded-3xl p-6 sm:p-10 space-y-8 shadow-sm"
      >
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold">
            <Building2 className="h-4 w-4" /> About Our Institution
          </div>
          <h2 id="institution-heading" className="text-2xl sm:text-3xl font-semibold">
            Manikam Ramaswami College of Arts &amp; Science, Madurai
          </h2>
          <p className="text-sm sm:text-base text-sand leading-relaxed">
            Located at Pamban Swamy Nagar, Thiruparankundram, Madurai (affiliated to Madurai Kamaraj
            University), Manikam Ramaswami College of Arts &amp; Science champions experiential,
            industry-ready education under its motto &ldquo;Inspire &bull; Lead &bull; Excel&rdquo;.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-porcelain/10 border border-white/15 rounded-2xl p-5 space-y-2">
            <Sparkles className="h-5 w-5 text-gold" />
            <h3 className="font-semibold text-base">Student Creativity &amp; Entrepreneurship</h3>
            <p className="text-xs sm:text-sm text-sand leading-relaxed">
              Students transform studio skills into real handmade products and earn directly from
              their craft—building confidence, pricing awareness, and entrepreneurial independence
              before graduation.
            </p>
          </div>

          <div className="bg-porcelain/10 border border-white/15 rounded-2xl p-5 space-y-2">
            <BookOpen className="h-5 w-5 text-sky-300" />
            <h3 className="font-semibold text-base">Practical Business Learning</h3>
            <p className="text-xs sm:text-sm text-sand leading-relaxed">
              Every order, custom design brief, and event booking gives students hands-on practice
              in quality assurance, client communication, fulfilment timelines, and portfolio
              building.
            </p>
          </div>

          <div className="bg-porcelain/10 border border-white/15 rounded-2xl p-5 space-y-2">
            <Award className="h-5 w-5 text-emerald-300" />
            <h3 className="font-semibold text-base">Collaboration Between Departments</h3>
            <p className="text-xs sm:text-sm text-sand leading-relaxed">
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
