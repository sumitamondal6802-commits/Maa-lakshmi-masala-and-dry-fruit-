import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { HeroSlide, ProductCategory } from '../types';
import { VegetableVisual } from './VegetableVisual';

const AUTOPLAY_INTERVAL_MS = 6500;

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function formatBnTwoDigits(num: number): string {
  return String(num)
    .padStart(2, '0')
    .replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

interface HeroSlideShowcaseProps {
  slides: HeroSlide[];
  user: User | null;
  onSignIn: () => void | Promise<void>;
  onSelectCategoryAndScroll: (category: 'all' | ProductCategory) => void;
  onOpenTracking: () => void;
}

export function HeroSlideShowcase({
  slides,
  user,
  onSignIn,
  onSelectCategoryAndScroll,
  onOpenTracking,
}: HeroSlideShowcaseProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeSlides = useMemo(
    () =>
      slides
        .filter((s) => s.isActive)
        .slice()
        .sort((a, b) => a.order - b.order),
    [slides]
  );

  const slideCount = activeSlides.length;
  const safeIndex = slideCount > 0 ? activeIndex % slideCount : 0;
  const activeSlide = slideCount > 0 ? activeSlides[safeIndex] : null;

  useEffect(() => {
    if (slideCount > 0 && activeIndex >= slideCount) {
      setActiveIndex(0);
    }
  }, [slideCount, activeIndex]);

  const goToNext = useCallback(() => {
    if (slideCount <= 1) return;
    setActiveIndex((prev) => (prev + 1) % slideCount);
  }, [slideCount]);

  const goToPrev = useCallback(() => {
    if (slideCount <= 1) return;
    setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
  }, [slideCount]);

  useEffect(() => {
    if (prefersReducedMotion || isHovered || slideCount <= 1) return;
    const timer = window.setInterval(goToNext, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, isHovered, slideCount, goToNext]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToPrev();
    }
  };

  const tabGridColsClass =
    slideCount <= 1
      ? 'grid-cols-1'
      : slideCount === 2
        ? 'grid-cols-2'
        : slideCount === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-2 lg:grid-cols-4';

  return (
    <section
      aria-roledescription="carousel"
      aria-label="খাঁটি মসলা ও প্রিমিয়াম ড্রাই ফ্রুটসের স্লাইড প্রদর্শনী"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onKeyDown={handleKeyDown}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8"
    >
      {/* Quiet Customer Welcome / Email Sign-in Bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-4 text-xs text-[#5B635C]">
        {user ? (
          <p className="font-medium text-[#1B5E3A]">
            স্বাগতম, {user.displayName || 'ক্রেতা'}
          </p>
        ) : (
          <p>
            নিজের অর্ডার সংরক্ষণ ও ট্র্যাক করতে{' '}
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="font-semibold text-[#1B5E3A] hover:underline underline-offset-4 cursor-pointer"
            >
              নিজের মেইল আইডি দিয়ে লগইন করুন
            </button>
          </p>
        )}

        <div className="hidden sm:flex items-center gap-3 text-xs text-[#5B635C]">
          <span>₹199+ অর্ডারে ফ্রি ডেলিভারি</span>
          <span aria-hidden="true">·</span>
          <span>UPI, PhonePe, Google Pay ও COD</span>
        </div>
      </div>

      {/* Main Framed Slide Stage (renders gracefully only when at least 1 active slide exists) */}
      {activeSlide && (
        <div className="relative rounded-2xl overflow-hidden border border-[#E3E7E2] bg-[#141A15] shadow-xs">
          <div className="relative min-h-[430px] sm:min-h-[470px] lg:min-h-[500px] flex items-end lg:items-center">
            {/* Background Slide Photography */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${activeSlide.id}-${activeSlide.imageUrl.slice(0, 48)}`}
                initial={prefersReducedMotion ? false : { opacity: 0.25, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0.25 }}
                transition={{
                  duration: prefersReducedMotion ? 0.01 : 0.45,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute inset-0"
              >
                {activeSlide.imageUrl && !failedImages[activeSlide.id] ? (
                  <img
                    src={activeSlide.imageUrl}
                    alt={activeSlide.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({
                        ...prev,
                        [activeSlide.id]: true,
                      }))
                    }
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <VegetableVisual
                    nameBn={activeSlide.tabLabel}
                    illustrationKey={activeSlide.fallbackKey}
                  />
                )}
                {/* Measured Contrast Scrim for WCAG AA Legibility */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#101712]/95 via-[#101712]/72 to-[#101712]/25 lg:bg-gradient-to-r lg:from-[#101712]/92 lg:via-[#101712]/68 lg:to-[#101712]/12"
                />
              </motion.div>
            </AnimatePresence>

            {/* Editorial Slide Content Overlay */}
            <div className="relative z-10 w-full px-6 py-8 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeSlide.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{
                    duration: prefersReducedMotion ? 0.01 : 0.3,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="max-w-xl"
                >
                  <p className="text-xs sm:text-sm font-medium tracking-[0.01em] text-[#D7E3D9] mb-3">
                    {formatBnTwoDigits(safeIndex + 1)} / {formatBnTwoDigits(slideCount)} ·{' '}
                    {activeSlide.kicker}
                  </p>

                  <h1
                    className="font-display font-bold text-[#FAFAF8] leading-[1.2] tracking-[0.01em] mb-4"
                    style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3.15rem)', textWrap: 'balance' }}
                  >
                    {activeSlide.headline}
                  </h1>

                  <p className="text-sm sm:text-base text-[#E4EBE5] leading-relaxed max-w-lg mb-6">
                    {activeSlide.description}
                  </p>

                  {/* Unboxed Slide Highlights */}
                  {activeSlide.highlights.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-[13px] text-[#C8D8CB] mb-7">
                      {activeSlide.highlights.map((item, idx) => (
                        <span key={`${item}-${idx}`} className="inline-flex items-center gap-3">
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          <span>{item}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Primary & Secondary Actions */}
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => onSelectCategoryAndScroll(activeSlide.targetCategory)}
                      className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <span>{activeSlide.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={onOpenTracking}
                      className="inline-flex items-center px-5 py-3 min-h-[44px] text-sm font-semibold text-[#FAFAF8] bg-[#18221B]/75 hover:bg-[#18221B] border border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      অর্ডার ট্র্যাক করুন
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Slide Navigation Arrows Only */}
            {slideCount > 1 && (
              <div className="absolute top-4 right-4 lg:top-auto lg:bottom-6 lg:right-8 z-20 flex items-center gap-2">
                <button
                  type="button"
                  onClick={goToPrev}
                  aria-label="আগের স্লাইড"
                  className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-lg bg-[#101712]/70 hover:bg-[#101712]/90 text-[#FAFAF8] border border-white/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goToNext}
                  aria-label="পরের স্লাইড"
                  className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-lg bg-[#101712]/70 hover:bg-[#101712]/90 text-[#FAFAF8] border border-white/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          {/* Bottom Editorial Slide Template Selector Strip */}
          {slideCount > 1 && (
            <div
              role="tablist"
              aria-label="মসলা ও ড্রাই ফ্রুটসের স্লাইড নির্বাচন"
              className={`grid ${tabGridColsClass} bg-white border-t border-[#E3E7E2] divide-x divide-y lg:divide-y-0 divide-[#E3E7E2]`}
            >
              {activeSlides.map((slide, index) => {
                const isActive = index === safeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveIndex(index)}
                    className={`relative text-left px-4 py-3.5 sm:px-5 sm:py-4 min-h-[52px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1B5E3A] ${
                      isActive
                        ? 'bg-[#F2F6F3] text-[#181A18]'
                        : 'bg-white text-[#5B635C] hover:bg-[#FAFAF8] hover:text-[#181A18]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 top-0 h-[2.5px] transition-opacity duration-200 ${
                        isActive ? 'bg-[#1B5E3A] opacity-100' : 'bg-transparent opacity-0'
                      }`}
                    />
                    <span className="flex items-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap overflow-hidden">
                      <span
                        className={`font-mono-num text-xs ${
                          isActive ? 'text-[#1B5E3A]' : 'text-[#7B837C]'
                        }`}
                      >
                        {formatBnTwoDigits(index + 1)}.
                      </span>
                      <span className="truncate">{slide.tabLabel}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
