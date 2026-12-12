import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../lib/api';
import { ConveyorBeltMenu } from '../components/ConveyorBeltMenu';
import { OrderDishModal } from '../components/OrderDishModal';
import type { PublicRoute } from '../components/Layout';
import type { MenuCategory, MenuItem, PublicSiteConfig } from '../types/restaurant';

interface MenuPageProps {
  onNavigate?: (path: PublicRoute) => void;
  initialCategories?: MenuCategory[];
  initialItems?: MenuItem[];
  publicConfig?: PublicSiteConfig | null;
}

export const MenuPage: React.FC<MenuPageProps> = ({
  onNavigate,
  initialCategories = [],
  initialItems = [],
  publicConfig = null,
}) => {
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderModalDish, setOrderModalDish] = useState<MenuItem | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>(initialCategories);
  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [dietFilter, setDietFilter] = useState<'all' | 'featured' | 'nonveg' | 'veg'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(initialItems.length === 0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCategories.length > 0 && categories.length === 0) {
      setCategories(initialCategories);
    }
    if (initialItems.length > 0 && items.length === 0) {
      setItems(initialItems);
      setLoading(false);
    }
  }, [initialCategories, initialItems, categories.length, items.length]);

  useEffect(() => {
    let active = true;
    if (items.length === 0) {
      setLoading(true);
    }
    api
      .getPublicMenu()
      .then((data) => {
        if (!active) return;
        setCategories(data.categories);
        setItems(data.items);
        setError(null);
      })
      .catch((err: Error) => {
        if (!active) return;
        if (items.length === 0) {
          setError(err.message || 'Unable to load menu right now.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== 'all' && item.category_id !== activeCategory) return false;
      if (dietFilter === 'featured' && !item.is_featured) return false;
      if (dietFilter === 'nonveg' && !item.is_non_veg) return false;
      if (dietFilter === 'veg' && item.is_non_veg) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, activeCategory, dietFilter, searchQuery]);

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-10 md:py-12 overflow-x-clip">
      {/* Header */}
      <div className="max-w-2xl mb-6">
        <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold mb-1.5">
          Dastarkhwan Selection
        </p>
        <h1 className="font-serif text-3xl md:text-5xl font-semibold text-[#291B17] leading-[1.06]">
          The Royal Kitchen Menu
        </h1>
        <p className="mt-2.5 text-sm md:text-base text-[#291B17]/75 leading-relaxed">
          Four royal Mughlai chicken classics—Chicken Biryani, Chicken Korma, Chicken Tikka, and Chicken Changezi—prepared daily to order.
        </p>
      </div>

      {/* Category & Diet Filters */}
      <div className="border-y border-[#291B17]/12 py-4 mb-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-4 py-2 text-xs font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeCategory === 'all'
                ? 'bg-[#641D26] text-[#FFF8E9]'
                : 'bg-[#F6EEDC] text-[#291B17]/80 hover:text-[#291B17]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 text-xs font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeCategory === cat.id
                  ? 'bg-[#641D26] text-[#FFF8E9]'
                  : 'bg-[#F6EEDC] text-[#291B17]/80 hover:text-[#291B17]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#F6EEDC] self-start">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'featured', label: 'Signature' },
                { id: 'nonveg', label: 'Non-Veg' },
                { id: 'veg', label: 'Vegetarian' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDietFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  dietFilter === opt.id
                    ? 'bg-[#FFF8E9] text-[#291B17] shadow-xs'
                    : 'text-[#291B17]/65 hover:text-[#291B17]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#291B17]/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes or spices..."
              aria-label="Search menu dishes"
              className="w-full pl-9 pr-3 py-2 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] placeholder:text-[#291B17]/45 focus:outline-none focus:border-[#641D26]"
            />
          </div>
        </div>
      </div>

      {/* States */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="border border-[#291B17]/10 bg-[#F6EEDC]/50 h-96 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="border border-[#641D26]/30 bg-[#F6EEDC] p-8 text-center">
          <p className="text-sm text-[#641D26] font-medium">{error}</p>
        </div>
      )}

      {!loading && !error && filteredItems.length === 0 && (
        <div className="border border-[#291B17]/12 bg-[#F6EEDC]/60 p-12 text-center space-y-3">
          <p className="font-serif text-2xl text-[#291B17]">No dishes match your selection</p>
          <p className="text-sm text-[#291B17]/70">
            Try clearing your search or switching back to all menu categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setDietFilter('all');
              setSearchQuery('');
            }}
            className="mt-2 px-5 py-2 border border-[#291B17] text-xs tracking-[0.16em] uppercase hover:bg-[#641D26] hover:text-[#FFF8E9] hover:border-[#641D26] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Interactive Black Conveyor Belt Menu */}
      {!loading && !error && filteredItems.length > 0 && (
        <ConveyorBeltMenu
          items={items}
          highlightedIds={
            activeCategory !== 'all' || dietFilter !== 'all' || searchQuery.trim().length > 0
              ? new Set(filteredItems.map((i) => i.id))
              : null
          }
          focusDishId={
            activeCategory !== 'all' || searchQuery.trim().length > 0
              ? filteredItems[0]?.id ?? null
              : null
          }
          compactHeading
          autoPlay={publicConfig?.conveyorAutoPlay ?? true}
          eyebrow="Royal Dastarkhwan Belt"
          heading="Choose Directly From the Moving Belt"
          onOrderDish={(dish) => {
            setOrderModalDish(dish);
            setOrderModalOpen(true);
          }}
          onReserveDish={() => {
            if (onNavigate) {
              onNavigate('/contact');
            } else {
              window.location.href = '/contact';
            }
          }}
        />
      )}

      <OrderDishModal
        open={orderModalOpen}
        initialDish={orderModalDish}
        menuItems={items}
        publicConfig={publicConfig}
        onClose={() => setOrderModalOpen(false)}
      />
    </div>
  );
};
