import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, Minus, Plus, Search, ShoppingBag, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CartItem, HeroSlide, Product, ProductCategory } from '../types';
import { CATEGORY_LABELS, VALID_PRODUCT_CATEGORIES } from '../types';
import { HeroSlideShowcase } from './HeroSlideShowcase';
import { BottomProduceSlider } from './BottomProduceSlider';
import { VegetableVisual } from './VegetableVisual';

interface StorefrontViewProps {
  products: Product[];
  heroSlides: HeroSlide[];
  loadingProducts: boolean;
  cart: CartItem[];
  user: User | null;
  initialCategory?: 'all' | ProductCategory;
  onSignIn: () => void | Promise<void>;
  onAddToCart: (product: Product) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onOpenTracking: () => void;
}

const CATEGORIES: Array<'all' | ProductCategory> = [
  'all',
  ...VALID_PRODUCT_CATEGORIES,
];

export function StorefrontView({
  products,
  heroSlides,
  loadingProducts,
  cart,
  user,
  initialCategory = 'all',
  onSignIn,
  onAddToCart,
  onUpdateQty,
  onOpenTracking,
}: StorefrontViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>(initialCategory);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);
  const [searchQuery, setSearchQuery] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [cart]);

  const normalizedSearchQuery = useMemo(
    () => searchQuery.trim().normalize('NFC').toLowerCase(),
    [searchQuery]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (inStockOnly && (!p.isAvailable || p.stock <= 0)) return false;
      if (!normalizedSearchQuery) return true;
      return p.nameBn.normalize('NFC').toLowerCase().includes(normalizedSearchQuery);
    });
  }, [products, selectedCategory, normalizedSearchQuery, inStockOnly]);

  const scrollToCatalog = () => {
    const el = document.getElementById('vegetable-catalog');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSearchInputChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim() && selectedCategory !== 'all') {
      setSelectedCategory('all');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    scrollToCatalog();
  };

  const handleSelectCategoryAndScroll = (category: 'all' | ProductCategory) => {
    setSelectedCategory(category);
    setSearchQuery('');
    scrollToCatalog();
  };

  return (
    <div className="space-y-12 pb-20">
      {/* Top Storefront Bengali Name Search Bar */}
      <section
        aria-label="বাংলা নামে পণ্য অনুসন্ধান"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 -mb-6"
      >
        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="flex items-center gap-2 bg-white border border-[#D4DBD3] rounded-xl p-1.5 shadow-2xs focus-within:border-[#1B5E3A] focus-within:ring-2 focus-within:ring-[#1B5E3A]/15 transition-all"
        >
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-[#5B635C] absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              placeholder="বাংলা নামে মসলা বা ড্রাই ফ্রুটস খুঁজুন (যেমন: হলুদ, জিরা, কাজু, কাঠবাদাম, খেজুর...)"
              aria-label="বাংলা নামে মসলা বা ড্রাই ফ্রুটস খুঁজুন"
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-transparent text-[#181A18] placeholder:text-[#7B837C] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="অনুসন্ধান মুছুন"
                className="absolute right-2 w-7 h-7 flex items-center justify-center rounded-md text-[#5B635C] hover:bg-[#F2F4F1] hover:text-[#181A18] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="px-4 sm:px-5 py-2.5 min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            খুঁজুন
          </button>
        </form>

        {/* Live Search Status & Quick Results Strip when typing */}
        {normalizedSearchQuery && (
          <div className="mt-3 bg-white border border-[#E3E7E2] rounded-xl p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-[#4B524C]">
                “<strong className="text-[#181A18]">{searchQuery.trim()}</strong>” নামে{' '}
                <span className="font-mono-num font-semibold text-[#1B5E3A]">
                  {filteredProducts.length}
                </span>
                টি পণ্য পাওয়া গেছে
              </p>
              <div className="flex items-center gap-3">
                {filteredProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={scrollToCatalog}
                    className="inline-flex items-center gap-1 font-semibold text-[#1B5E3A] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>নিচে সব ফলাফল দেখুন</span>
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="font-medium text-[#5B635C] hover:text-[#181A18] cursor-pointer"
                >
                  মুছুন
                </button>
              </div>
            </div>

            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                {filteredProducts.slice(0, 6).map((product) => {
                  const qtyInCart = cartQtyMap.get(product.id) ?? 0;
                  const isOutOfStock = !product.isAvailable || product.stock <= 0;
                  return (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 p-2.5 rounded-lg border border-[#EEF1ED] bg-[#FAFAF8]"
                    >
                      <div className="w-14 h-12 rounded-md overflow-hidden bg-[#F2F4F1] shrink-0">
                        <VegetableVisual
                          imageUrl={product.imageUrl}
                          illustrationKey={product.illustrationKey}
                          nameBn={product.nameBn}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#181A18] truncate">
                          {product.nameBn}
                        </p>
                        <p className="text-xs text-[#5B635C] truncate">
                          {product.unit} ·{' '}
                          <span className="font-mono-num font-semibold text-[#181A18]">
                            ₹{product.price}
                          </span>
                        </p>
                      </div>
                      {isOutOfStock ? (
                        <span className="text-[11px] font-semibold text-[#B91C1C] shrink-0">
                          স্টক নেই
                        </span>
                      ) : qtyInCart > 0 ? (
                        <div className="inline-flex items-center border border-[#1B5E3A] rounded-md bg-white shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, -1)}
                            aria-label={`${product.nameBn} পরিমাণ কমান`}
                            className="w-7 h-7 flex items-center justify-center text-[#1B5E3A] hover:bg-[#1B5E3A]/10 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono-num text-xs font-bold text-[#181A18]">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, 1)}
                            disabled={qtyInCart >= product.stock}
                            aria-label={`${product.nameBn} পরিমাণ বাড়ান`}
                            className="w-7 h-7 flex items-center justify-center text-[#1B5E3A] hover:bg-[#1B5E3A]/10 disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddToCart(product)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          যোগ করুন
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#5B635C]">
                এই বাংলা নামে কোনো মসলা বা ড্রাই ফ্রুটস মেলেনি। অন্য বানান বা নাম লিখে চেষ্টা করুন।
              </p>
            )}
          </div>
        )}
      </section>

      {/* Section 1: Spice & Dry Fruit Hero Slide Templates */}
      <HeroSlideShowcase
        slides={heroSlides}
        user={user}
        onSignIn={onSignIn}
        onSelectCategoryAndScroll={handleSelectCategoryAndScroll}
        onOpenTracking={onOpenTracking}
      />

      {/* Section 2: Categories & Product Catalog */}
      <section id="vegetable-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E3E7E2]">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181A18]">
              আমাদের বাছাই করা পণ্যের তালিকা
            </h2>
            <p className="text-sm text-[#5B635C] mt-1">
              প্রতিটি পণ্য ১০০% ভেজালমুক্ত ও এয়ার-টাইট প্যাকেজিংয়ে সরবরাহ করা হয়
              {normalizedSearchQuery && (
                <>
                  {' '}· অনুসন্ধান: <strong className="text-[#181A18]">“{searchQuery.trim()}”</strong>
                </>
              )}
            </p>
          </div>

          {/* Active Search Clear & Availability Filter */}
          <div className="flex flex-wrap items-center gap-2.5">
            {normalizedSearchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold text-[#4B524C] bg-[#F2F4F1] hover:bg-[#E3E7E2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>অনুসন্ধান মুছুন</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setInStockOnly((v) => !v)}
              className={`px-4 py-2.5 min-h-[42px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inStockOnly
                  ? 'bg-[#1B5E3A] text-white border-[#1B5E3A]'
                  : 'bg-white text-[#3F4640] border-[#D4DBD3] hover:bg-[#F2F4F1]'
              }`}
            >
              এখনই অর্ডারযোগ্য
            </button>
          </div>
        </div>

        {/* Interactive Category Segmented Bar */}
        <div
          role="tablist"
          aria-label="মসলা ও ড্রাই ফ্রুটসের ক্যাটাগরি"
          className="flex items-center gap-1.5 overflow-x-auto py-5 no-scrollbar"
        >
          <div className="inline-flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-xl border border-[#E3E7E2]">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 min-h-[38px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#181A18] font-semibold shadow-xs'
                      : 'text-[#4B524C] hover:text-[#181A18]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {loadingProducts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 pt-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-[#E3E7E2] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EBEEEA]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/2 bg-[#EBEEEA] rounded" />
                  <div className="h-5 w-2/3 bg-[#EBEEEA] rounded" />
                  <div className="h-10 w-full bg-[#EBEEEA] rounded-lg mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center bg-white border border-[#E3E7E2] rounded-xl mt-2">
            <p className="text-base font-semibold text-[#181A18]">কোনো পণ্য পাওয়া যায়নি</p>
            <p className="text-sm text-[#5B635C] mt-1">
              অনুগ্রহ করে অন্য ক্যাটাগরি নির্বাচন করুন বা অনুসন্ধান শব্দ পরিবর্তন করুন।
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
                setInStockOnly(false);
              }}
              className="mt-4 px-5 py-2.5 text-sm font-semibold text-[#1B5E3A] border border-[#1B5E3A] rounded-lg hover:bg-[#1B5E3A]/5 transition-colors whitespace-nowrap cursor-pointer"
            >
              সব পণ্য দেখুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 pt-2">
            {filteredProducts.map((product) => {
              const qtyInCart = cartQtyMap.get(product.id) ?? 0;
              const isOutOfStock = !product.isAvailable || product.stock <= 0;
              const isLowStock = !isOutOfStock && product.stock <= 10;

              return (
                <article
                  key={product.id}
                  className="group bg-white border border-[#E3E7E2] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                >
                  {/* 4:3 Studio Product Visual */}
                  <div className="aspect-[4/3] w-full bg-[#F2F4F1] overflow-hidden">
                    <VegetableVisual
                      imageUrl={product.imageUrl}
                      illustrationKey={product.illustrationKey}
                      nameBn={product.nameBn}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  {/* Card Body — Identical Field Order, Zero Pill Badges */}
                  <div className="p-5 flex flex-col flex-1">
                    {/* Quiet 1-line unboxed metadata */}
                    <div className="flex items-center gap-1.5 text-xs text-[#5B635C] mb-1.5 flex-wrap">
                      <span>{CATEGORY_LABELS[product.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.unit}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isOutOfStock
                            ? 'text-[#B91C1C] font-semibold'
                            : isLowStock
                              ? 'text-[#B45309] font-medium'
                              : 'text-[#1B5E3A] font-medium'
                        }
                      >
                        {isOutOfStock
                          ? 'স্টক শেষ'
                          : isLowStock
                            ? `মাত্র ${product.stock} বাকি`
                            : 'স্টকে আছে'}
                      </span>
                    </div>

                    {/* Product Name & Origin */}
                    <h3 className="text-lg font-semibold text-[#181A18] leading-snug">
                      {product.nameBn}
                    </h3>
                    <p className="text-xs text-[#5B635C] mt-1 line-clamp-2 leading-relaxed">
                      {product.description} ({product.origin})
                    </p>

                    {/* Price & Cart Action pinned to baseline */}
                    <div className="mt-auto pt-4 flex items-center justify-between gap-4 border-t border-[#F0F2EF]">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num text-xl font-bold text-[#181A18]">
                          ₹{product.price}
                        </span>
                        {product.mrp > product.price && (
                          <span className="font-mono-num text-xs text-[#7B837C] line-through">
                            ₹{product.mrp}
                          </span>
                        )}
                      </div>

                      {isOutOfStock ? (
                        <button
                          type="button"
                          disabled
                          className="px-4 py-2 min-h-[40px] text-xs font-semibold text-[#7B837C] bg-[#F2F4F1] rounded-lg cursor-not-allowed whitespace-nowrap shrink-0"
                        >
                          স্টক নেই
                        </button>
                      ) : qtyInCart > 0 ? (
                        <div className="inline-flex items-center border border-[#1B5E3A] rounded-lg bg-[#1B5E3A]/5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, -1)}
                            aria-label={`${product.nameBn} পরিমাণ কমান`}
                            className="w-10 h-10 flex items-center justify-center text-[#1B5E3A] hover:bg-[#1B5E3A]/10 rounded-l-lg transition-colors cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-8 text-center font-mono-num text-sm font-bold text-[#181A18]">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, 1)}
                            disabled={qtyInCart >= product.stock}
                            aria-label={`${product.nameBn} পরিমাণ বাড়ান`}
                            className="w-10 h-10 flex items-center justify-center text-[#1B5E3A] hover:bg-[#1B5E3A]/10 disabled:opacity-40 rounded-r-lg transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddToCart(product)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>কার্টে যোগ করুন</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Vegetable & Spice Sliding Showcase & Store Promise Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <BottomProduceSlider onSelectCategory={handleSelectCategoryAndScroll} />

        <div className="border-t border-b border-[#E3E7E2] py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h3 className="text-base font-semibold text-[#181A18] mb-2">
              01. ১০০% খাঁটি মসলা ও বাছাই ড্রাই ফ্রুটস
            </h3>
            <p className="text-sm text-[#4B524C] leading-relaxed">
              ভেজাল ও কৃত্রিম রংমুক্ত গুঁড়ো ও গোটা মসলা এবং সেরা মানের কাজু, কাঠবাদাম, আখরোট ও
              খেজুর এয়ার-টাইট জিপলক প্যাকে স্বাস্থ্যসম্মতভাবে প্যাক করা হয়।
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#181A18] mb-2">
              02. সহজ অনলাইন ও ক্যাশ পেমেন্ট
            </h3>
            <p className="text-sm text-[#4B524C] leading-relaxed">
              UPI, PhonePe ও Google Pay-এর মাধ্যমে তাৎক্ষণিক পেমেন্ট করুন অথবা অর্ডার হাতে পেয়ে
              বাড়িতে নগদ টাকা দিন।
            </p>
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#181A18] mb-2">
              03. প্রতিটি ধাপে অর্ডার ট্র্যাকিং
            </h3>
            <p className="text-sm text-[#4B524C] leading-relaxed">
              অর্ডার গ্রহণ থেকে প্যাকিং এবং ডেলিভারি কর্মী রওনা হওয়া পর্যন্ত প্রতিটি আপডেট সরাসরি
              আপনার ফোনে দেখুন।
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
