import { useCallback, useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ProductCategory } from '../types';
import { CATEGORY_LABELS } from '../types';
import { VegetableVisual } from './VegetableVisual';

interface ProduceSlideCard {
  id: string;
  category: ProductCategory;
  origin: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  illustrationKey: string;
}

const PRODUCE_SHOWCASE_CARDS: ProduceSlideCard[] = [
  {
    id: 'showcase-turmeric-chili',
    category: 'ground_masala',
    origin: 'ইরোড ও গুন্টুর',
    title: 'খাঁটি হলুদ ও কাশ্মীরি লঙ্কা গুঁড়ো',
    subtitle: 'কৃত্রিম রংমুক্ত গাঢ় সোনালি হলুদ ও উজ্জ্বল লাল লঙ্কার আসল স্বাদ।',
    ctaLabel: 'গুঁড়ো মসলা দেখুন',
    imageUrl: '/src/assets/images/masala_turmeric_chili_1795810677099.jpg',
    illustrationKey: 'ground_masala',
  },
  {
    id: 'showcase-cashew-almond',
    category: 'dry_fruits',
    origin: 'গোয়া ও ক্যালিফোর্নিয়া',
    title: 'গোটা কাজু বাদাম ও কাঠবাদাম',
    subtitle: 'কড়কড়ে প্রিমিয়াম W240 গোটা কাজু ও পুষ্টিকর ক্যালিফোর্নিয়া কাঠবাদাম।',
    ctaLabel: 'ড্রাই ফ্রুটস দেখুন',
    imageUrl: '/src/assets/images/dryfruit_cashew_almond_1795899104431.jpg',
    illustrationKey: 'dry_fruits',
  },
  {
    id: 'showcase-garam-masala',
    category: 'whole_masala',
    origin: 'কেরালা মশলা বাগান',
    title: 'শাহী গোটা গরম মসলার সম্ভার',
    subtitle: 'সবুজ এলাচ, দারচিনি, লবঙ্গ, তেজপাতা ও গোলমরিচের সুগন্ধি প্যাক।',
    ctaLabel: 'গোটা মসলা দেখুন',
    imageUrl: '/src/assets/images/masala_whole_garam_1795810680743.jpg',
    illustrationKey: 'whole_masala',
  },
  {
    id: 'showcase-dates-raisins-figs',
    category: 'dates_raisins',
    origin: 'মদিনা ও আফগানিস্তান',
    title: 'মেডজুল খেজুর, সোনালি কিশমিশ ও আঞ্জির',
    subtitle: 'প্রাকৃতিক মিষ্টতায় ভরপুর নরম খেজুর, লম্বা সোনালি কিশমিশ ও ডুমুর।',
    ctaLabel: 'খেজুর ও কিশমিশ দেখুন',
    imageUrl: '/src/assets/images/dryfruit_dates_raisins_figs_1795899107815.jpg',
    illustrationKey: 'dates_raisins',
  },
  {
    id: 'showcase-walnut-pistachio',
    category: 'dry_fruits',
    origin: 'কাশ্মীর ও ইরান',
    title: 'কাশ্মীরি আখরোট ও ইরানি পেস্তা',
    subtitle: 'ওমেগা-৩ সমৃদ্ধ সাদা আখরোট গিরি ও হালকা রোস্টেড প্রিমিয়াম পেস্তা।',
    ctaLabel: 'আখরোট ও পেস্তা দেখুন',
    imageUrl: '/src/assets/images/dryfruit_walnut_pistachio_1795899105257.jpg',
    illustrationKey: 'dry_fruits',
  },
  {
    id: 'showcase-nuts-seeds-panchphoron',
    category: 'nuts_seeds',
    origin: 'প্রিমিয়াম হেলথ কালেকশন',
    title: 'মিক্স নাটস, চিয়া ও কুমড়ো বীজ',
    subtitle: 'প্রতিদিনের সকালের নাশতা ও সুস্বাস্থ্যের জন্য বাছাই করা সুপারফুড বীজ।',
    ctaLabel: 'বীজ ও মিক্স নাটস দেখুন',
    imageUrl: '/src/assets/images/hero_spice_dryfruit_collection_1795899105414.jpg',
    illustrationKey: 'nuts_seeds',
  },
];

const AUTO_SLIDE_MS = 5200;

interface BottomProduceSliderProps {
  onSelectCategory: (category: 'all' | ProductCategory) => void;
}

export function BottomProduceSlider({ onSelectCategory }: BottomProduceSliderProps) {
  const prefersReducedMotion = useReducedMotion();
  const [visibleCount, setVisibleCount] = useState(3);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const updateCount = () => {
      if (window.innerWidth < 640) {
        setVisibleCount(1);
      } else if (window.innerWidth < 1024) {
        setVisibleCount(2);
      } else {
        setVisibleCount(3);
      }
    };
    updateCount();
    window.addEventListener('resize', updateCount);
    return () => window.removeEventListener('resize', updateCount);
  }, []);

  const maxIndex = Math.max(0, PRODUCE_SHOWCASE_CARDS.length - visibleCount);

  useEffect(() => {
    setSlideIndex((prev) => Math.min(prev, maxIndex));
  }, [maxIndex]);

  const handleNext = useCallback(() => {
    setSlideIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  }, [maxIndex]);

  const handlePrev = useCallback(() => {
    setSlideIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  }, [maxIndex]);

  useEffect(() => {
    if (prefersReducedMotion || isHovered || maxIndex <= 0) return;
    const timer = window.setInterval(handleNext, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, isHovered, maxIndex, handleNext]);

  const totalSteps = maxIndex + 1;
  const shiftPercent = (100 / PRODUCE_SHOWCASE_CARDS.length) * slideIndex;

  return (
    <div
      aria-roledescription="carousel"
      aria-label="মসলা ও ড্রাই ফ্রুটসের বিশেষ সংগ্রহ স্লাইডার"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="space-y-6"
    >
      {/* Section Header & Prev/Next Arrows */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5B635C] mb-1">
            ভেজালমুক্ত গুঁড়ো ও গোটা মসলা · প্রিমিয়াম বাছাই ড্রাই ফ্রুটস
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181A18]">
            মসলা ও ড্রাই ফ্রুটসের বিশেষ সম্ভার
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="আগের মসলা ও ড্রাই ফ্রুটস স্লাইড"
            className="w-11 h-11 flex items-center justify-center rounded-lg border border-[#D4DBD3] bg-white text-[#181A18] hover:bg-[#F2F4F1] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="পরের মসলা ও ড্রাই ফ্রুটস স্লাইড"
            className="w-11 h-11 flex items-center justify-center rounded-lg border border-[#D4DBD3] bg-white text-[#181A18] hover:bg-[#F2F4F1] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Smooth Horizontal Sliding Track */}
      <div className="overflow-hidden">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{
            width: `${(PRODUCE_SHOWCASE_CARDS.length / visibleCount) * 100}%`,
            transform: `translateX(-${shiftPercent}%)`,
          }}
        >
          {PRODUCE_SHOWCASE_CARDS.map((card) => (
            <div
              key={card.id}
              className="px-2.5 sm:px-3 first:pl-0 last:pr-0 box-border"
              style={{ width: `${100 / PRODUCE_SHOWCASE_CARDS.length}%` }}
            >
              <article className="group h-full bg-white border border-[#E3E7E2] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                <div className="aspect-[16/10] w-full bg-[#F2F4F1] overflow-hidden">
                  <VegetableVisual
                    imageUrl={card.imageUrl}
                    illustrationKey={card.illustrationKey}
                    nameBn={card.title}
                    className="transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>

                <div className="p-5 flex flex-col flex-1">
                  <p className="text-xs text-[#5B635C] mb-1.5">
                    {CATEGORY_LABELS[card.category]} · {card.origin}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#181A18] leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-xs text-[#4B524C] mt-1.5 leading-relaxed line-clamp-2">
                    {card.subtitle}
                  </p>

                  <div className="mt-auto pt-4">
                    <button
                      type="button"
                      onClick={() => onSelectCategory(card.category)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3A] hover:text-[#14472B] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>

      {/* Subtle Step Progress Bar */}
      {totalSteps > 1 && (
        <div
          role="tablist"
          aria-label="স্লাইডার ধাপ নির্বাচন"
          className="flex items-center gap-2 pt-1"
        >
          {Array.from({ length: totalSteps }).map((_, idx) => {
            const active = idx === slideIndex;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`স্লাইড ধাপ ${idx + 1}`}
                onClick={() => setSlideIndex(idx)}
                className="py-2 flex-1 max-w-[64px] cursor-pointer group focus-visible:outline-none"
              >
                <span
                  className={`block h-1 rounded-full transition-colors ${
                    active
                      ? 'bg-[#1B5E3A]'
                      : 'bg-[#DCE2DA] group-hover:bg-[#A6B3A8]'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
