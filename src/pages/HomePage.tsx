import React, { useState } from 'react';
import { ArrowRight, Star } from 'lucide-react';
import { BiryaniBallet } from '../components/BiryaniBallet';
import { ConveyorBeltMenu } from '../components/ConveyorBeltMenu';
import { DishImage } from '../components/DishImage';
import { OrderDishModal } from '../components/OrderDishModal';
import type {
  AdminGalleryItem,
  AdminReview,
  MenuItem,
  PublicSiteConfig,
  RestaurantSettings,
} from '../types/restaurant';
import type { PublicRoute } from '../components/Layout';

interface HomePageProps {
  settings: RestaurantSettings | null;
  publicConfig: PublicSiteConfig | null;
  featuredDishes: MenuItem[];
  allMenuItems: MenuItem[];
  reviews: AdminReview[];
  galleryItems: AdminGalleryItem[];
  onNavigate: (path: PublicRoute) => void;
  introVisible?: boolean;
}

export const HomePage: React.FC<HomePageProps> = ({
  settings,
  publicConfig,
  featuredDishes,
  allMenuItems,
  reviews,
  galleryItems,
  onNavigate,
  introVisible = false,
}) => {
  const showcase = featuredDishes.slice(0, 4);
  const visibleGallery = galleryItems.filter((g) => g.isVisible).slice(0, 6);
  const [orderModalDish, setOrderModalDish] = useState<MenuItem | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  return (
    <div>
      {/* 1. Cinematic Chicken Dum Biryani Ingredient Ballet -> Assembly -> Masterpiece */}
      <BiryaniBallet onReserveClick={() => onNavigate('/contact')} isActive={!introVisible} />

      {/* 2. Signature Dishes — Animated Black Conveyor Belt */}
      <section className="max-w-[1360px] mx-auto px-5 md:px-10 py-16 md:py-24 border-t border-[#291B17]/10 overflow-x-clip">
        <ConveyorBeltMenu
          items={showcase}
          eyebrow="From the Royal Deg"
          heading="Signature Mughlai Creations"
          autoPlay={publicConfig?.conveyorAutoPlay ?? true}
          onReserveDish={() => onNavigate('/contact')}
          onOrderDish={(dish) => {
            setOrderModalDish(dish);
            setOrderModalOpen(true);
          }}
          headerAction={
            <button
              type="button"
              onClick={() => onNavigate('/menu')}
              className="inline-flex items-center gap-2 text-xs tracking-[0.18em] uppercase font-semibold text-[#641D26] hover:text-[#291B17] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Explore Full Menu</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          }
        />
      </section>

      {/* 3. Restaurant Introduction (2-column balanced split) */}
      <section className="bg-[#F6EEDC] border-y border-[#291B17]/10">
        <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-20 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold">
              The House of Alauddin Hotel
            </p>
            <h2 className="font-serif text-4xl md:text-5xl font-semibold leading-[1.06] text-[#291B17]">
              {settings?.hero_heading || 'Saffron, Smoke & Slow-Cooked Dum.'}
            </h2>
            <p className="text-base leading-relaxed text-[#291B17]/80">
              {settings?.hero_description ||
                'Born in the royal culinary tradition of Shahjahanabad, Alauddin Hotel pairs 24-hour saffron marinades, aged basmati, and sealed copper handi cookery in an intimate candlelit dining room.'}
            </p>
            <div className="grid grid-cols-2 gap-6 pt-4 border-t border-[#291B17]/15">
              <div>
                <p className="font-serif text-3xl font-semibold text-[#641D26] tabular-nums">
                  24 Hours
                </p>
                <p className="text-xs text-[#291B17]/70 mt-1">
                  Saffron &amp; hung-curd marination
                </p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold text-[#641D26] tabular-nums">
                  45 Mins
                </p>
                <p className="text-xs text-[#291B17]/70 mt-1">
                  Sealed clay-crust charcoal dum
                </p>
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="px-7 py-3 border border-[#291B17] text-xs font-semibold tracking-[0.18em] uppercase text-[#291B17] hover:bg-[#291B17] hover:text-[#FFF8E9] transition-colors cursor-pointer"
              >
                Read Our Story
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="h-full min-h-[340px] lg:min-h-[480px] overflow-hidden border border-[#291B17]/12">
              <img
                src="/src/assets/images/mughlai_royal_interior_1796490796407.webp"
                alt="Candlelit dining room with carved walnut arches and brass lanterns at Alauddin Hotel"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Optional Real Kitchen & Dining Gallery (only rendered when Admin publishes real photos) */}
      {visibleGallery.length > 0 && (
        <section className="max-w-[1360px] mx-auto px-5 md:px-10 pt-20">
          <div className="max-w-xl mb-10">
            <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold mb-2">
              From the House Gallery
            </p>
            <h2 className="font-serif text-3xl md:text-4xl font-semibold text-[#291B17]">
              Inside the Kitchen &amp; Dining Hall
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleGallery.map((item) => (
              <figure
                key={item.id}
                className="border border-[#291B17]/15 bg-[#FFFDF8] overflow-hidden"
              >
                <div className="h-56 overflow-hidden border-b border-[#291B17]/10">
                  <DishImage src={item.imageUrl} alt={item.title} aspectClass="w-full h-full" />
                </div>
                <figcaption className="p-4 space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B39455] font-semibold">
                    {item.category}
                  </p>
                  <p className="font-serif text-xl font-semibold text-[#291B17]">{item.title}</p>
                  <p className="text-xs text-[#291B17]/75 leading-relaxed">{item.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* 4. Real Published Guest Reviews */}
      <section className="max-w-[1360px] mx-auto px-5 md:px-10 py-20 md:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div className="max-w-xl">
            <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold mb-2">
              Guest Impressions
            </p>
            <h2 className="font-serif text-3xl md:text-4xl font-semibold text-[#291B17]">
              Words from the Dastarkhwan
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/contact')}
            className="text-xs tracking-[0.18em] uppercase font-semibold text-[#641D26] hover:text-[#291B17] transition-colors cursor-pointer self-start sm:self-auto"
          >
            Share Your Experience →
          </button>
        </div>

        {reviews.length === 0 ? (
          <div className="border border-[#291B17]/15 bg-[#F6EEDC]/55 p-8 md:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <p className="font-serif text-2xl font-semibold text-[#291B17]">
                No guest reviews published yet
              </p>
              <p className="text-sm text-[#291B17]/75 leading-relaxed">
                Dined with us recently? Leave a note about your meal and it will appear here once reviewed by our hospitality desk.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="px-6 py-3 bg-[#641D26] text-[#FFF8E9] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#291B17] transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              Write a Review
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
            {reviews.slice(0, 6).map((rev) => (
              <blockquote
                key={rev.id}
                className="border-t border-[#291B17]/15 pt-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${rev.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3.5 h-3.5 ${
                          idx < rev.rating ? 'fill-amber-500 text-amber-500' : 'text-[#291B17]/20'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="font-serif italic text-xl leading-relaxed text-[#291B17]/90">
                    “{rev.comment}”
                  </p>
                  {rev.adminReply && (
                    <p className="text-xs text-[#641D26] border-l-2 border-[#641D26]/40 pl-3 py-0.5">
                      Alauddin Hotel: {rev.adminReply}
                    </p>
                  )}
                </div>
                <footer>
                  <p className="text-sm font-semibold text-[#291B17]">{rev.customerName}</p>
                  <p className="text-xs text-[#291B17]/60 mt-0.5">{rev.dishOrVisit}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        )}
      </section>

      {/* 5. Reservation Call-to-Action */}
      <section className="bg-[#641D26] text-[#FFF8E9] border-t border-[#B39455]/30">
        <div className="max-w-[1100px] mx-auto px-5 md:px-10 py-20 text-center space-y-6">
          <p className="text-xs tracking-[0.26em] uppercase text-[#B39455] font-semibold">
            Private Alcoves &amp; Evening Service
          </p>
          <h2 className="font-serif text-4xl md:text-6xl font-semibold leading-tight">
            Reserve Your Evening at {settings?.restaurant_name || 'Alauddin Hotel'}
          </h2>
          <p className="text-sm md:text-base text-[#F6EEDC]/80 max-w-xl mx-auto leading-relaxed">
            Each dum handi is sealed to order. Reserve your table in advance for lunch, candlelit dinner, or private courtyard gatherings.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="px-8 py-3.5 bg-[#FFF8E9] text-[#641D26] text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#B39455] hover:text-[#291B17] transition-colors cursor-pointer"
            >
              Reserve a Table
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/menu')}
              className="px-8 py-3.5 border border-[#F6EEDC]/45 text-[#FFF8E9] text-xs font-semibold tracking-[0.2em] uppercase hover:border-[#FFF8E9] transition-colors cursor-pointer"
            >
              Browse Menu
            </button>
          </div>
        </div>
      </section>

      <OrderDishModal
        open={orderModalOpen}
        initialDish={orderModalDish}
        menuItems={allMenuItems.length > 0 ? allMenuItems : showcase}
        publicConfig={publicConfig}
        onClose={() => setOrderModalOpen(false)}
      />
    </div>
  );
};
