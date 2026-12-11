import React from 'react';
import type { RestaurantSettings } from '../types/restaurant';
import type { PublicRoute } from '../components/Layout';

interface AboutPageProps {
  settings: RestaurantSettings | null;
  onNavigate: (path: PublicRoute) => void;
}

const PILLARS = [
  {
    number: '01. Hand-Pounded Masalas',
    detail:
      'Every dawn, whole green cardamom from Idukki, Tellicherry peppercorns, mace, and roasted cumin are stone-milled in small batches so volatile essential oils remain vivid.',
  },
  {
    number: '02. Pampore Saffron & Aged Basmati',
    detail:
      'Two-year aged Dehraduni basmati is parboiled in spiced yakhni broth and layered with warm milk steeped in Grade-A Kashmiri saffron stigmas.',
  },
  {
    number: '03. The Sealed Copper Handi',
    detail:
      'Each biryani vessel is crowned with crisp birista shallots, pudina, and kewra, sealed with hand-rolled wheat dough, and finished slowly over resting charcoal embers.',
  },
];

export const AboutPage: React.FC<AboutPageProps> = ({ settings, onNavigate }) => {
  return (
    <div>
      {/* Editorial Story Hero */}
      <section className="max-w-[1360px] mx-auto px-5 md:px-10 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold">
            Our Heritage
          </p>
          <h1 className="font-serif text-4xl md:text-6xl font-semibold text-[#291B17] leading-[1.06]">
            The Craft of Patient Fire &amp; Imperial Spice
          </h1>
          <p className="text-base leading-relaxed text-[#291B17]/80 whitespace-pre-line">
            {settings?.about_story ||
              'For three generations, the ustads of Alauddin Hotel have guarded a patient culinary discipline: never rush the embers, never grind a spice before dawn, and never break the wheat-dough seal of a dum handi before it reaches the guest’s table.'}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="px-7 py-3 bg-[#641D26] text-[#FFF8E9] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#291B17] transition-colors cursor-pointer"
            >
              Reserve Your Table
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[340px] lg:min-h-[460px] overflow-hidden border border-[#291B17]/12">
            <img
              src="/src/assets/images/mughlai_korma_kebab_feast_1796490796196.webp"
              alt="Royal Mughlai korma, seekh kebabs, and flaky warqi paratha served in brassware"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Culinary Pillars */}
      <section className="bg-[#F6EEDC] border-y border-[#291B17]/10">
        <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-20">
          <div className="max-w-xl mb-12">
            <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold mb-2">
              Mughlai Discipline
            </p>
            <h2 className="font-serif text-3xl md:text-5xl font-semibold text-[#291B17]">
              Three Traditions We Never Compromise
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {PILLARS.map((pillar) => (
              <div key={pillar.number} className="border-t border-[#291B17]/15 pt-6 space-y-3">
                <h3 className="font-serif text-2xl font-semibold text-[#291B17]">
                  {pillar.number}
                </h3>
                <p className="text-sm leading-relaxed text-[#291B17]/80">{pillar.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dining Atmosphere */}
      <section className="max-w-[1360px] mx-auto px-5 md:px-10 py-20 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
        <div className="lg:col-span-7 order-2 lg:order-1">
          <div className="h-full min-h-[320px] lg:min-h-[420px] overflow-hidden border border-[#291B17]/12">
            <img
              src="/src/assets/images/mughlai_royal_interior_1796490796407.webp"
              alt="Intimate candlelit walnut arches and pierced brass lanterns inside Alauddin Hotel"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
        <div className="lg:col-span-5 order-1 lg:order-2 flex flex-col justify-center space-y-5">
          <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold">
            Atmosphere
          </p>
          <h2 className="font-serif text-3xl md:text-4xl font-semibold text-[#291B17]">
            Carved Walnut, Brass Light &amp; Unhurried Conversation
          </h2>
          <p className="text-sm md:text-base leading-relaxed text-[#291B17]/80">
            Designed for lingering evenings rather than hurried turnarounds, our dining hall pairs warm ivory linens, pierced antique brass jaali lanterns, and bespoke copper serviceware crafted in Moradabad.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/menu')}
              className="px-7 py-3 border border-[#291B17] text-xs font-semibold tracking-[0.18em] uppercase text-[#291B17] hover:bg-[#641D26] hover:text-[#FFF8E9] hover:border-[#641D26] transition-colors cursor-pointer"
            >
              Explore the Menu
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
