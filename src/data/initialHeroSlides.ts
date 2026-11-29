import type { HeroSlide } from '../types';

export const SLIDE_BANNER_PRESETS = [
  {
    label: 'প্রিমিয়াম ড্রাই ফ্রুটস (ব্যানার)',
    value: '/src/assets/images/hero_premium_dry_fruits_1795899103567.jpg',
    fallbackKey: 'dry_fruits',
  },
  {
    label: 'খাঁটি বাঙালি মসলা (ব্যানার)',
    value: '/src/assets/images/hero_pure_spices_masala_1795854008120.jpg',
    fallbackKey: 'ground_masala',
  },
  {
    label: 'মসলা ও ড্রাই ফ্রুটস সম্ভার (ব্যানার)',
    value: '/src/assets/images/hero_spice_dryfruit_collection_1795899105414.jpg',
    fallbackKey: 'nuts_seeds',
  },
  {
    label: 'কাজু ও কাঠবাদাম',
    value: '/src/assets/images/dryfruit_cashew_almond_1795899104431.jpg',
    fallbackKey: 'dry_fruits',
  },
  {
    label: 'আখরোট ও পেস্তা',
    value: '/src/assets/images/dryfruit_walnut_pistachio_1795899105257.jpg',
    fallbackKey: 'dry_fruits',
  },
  {
    label: 'খেজুর, কিশমিশ ও ডুমুর',
    value: '/src/assets/images/dryfruit_dates_raisins_figs_1795899107815.jpg',
    fallbackKey: 'dates_raisins',
  },
  {
    label: 'হলুদ ও লঙ্কা গুঁড়ো',
    value: '/src/assets/images/masala_turmeric_chili_1795810677099.jpg',
    fallbackKey: 'ground_masala',
  },
  {
    label: 'গোটা গরম মসলা',
    value: '/src/assets/images/masala_whole_garam_1795810680743.jpg',
    fallbackKey: 'whole_masala',
  },
] as const;

export const INITIAL_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-pure-spices-masala',
    order: 1,
    tabLabel: 'খাঁটি গুঁড়ো ও গোটা মসলা',
    kicker: 'ভেজালমুক্ত খাঁটি স্বাদ · ইরোড, গুন্টুর ও কেরালা',
    headline: 'খাঁটি হলুদ, লঙ্কা, জিরা ও শাহী গরম মসলার আসল সুবাস',
    description:
      'কোনো কৃত্রিম রং বা ভেজাল ছাড়াই ঠান্ডা পদ্ধতিতে ভাঙানো গুঁড়ো মসলা, বাঙালি পাঁচফোড়ন ও বাছাই করা গোটা গরম মসলা।',
    highlights: [
      '১০০% রংমুক্ত খাঁটি ইরোড হলুদ',
      'কেরালার সুগন্ধি এলাচ ও দারচিনি',
      '₹199+ অর্ডারে ফ্রি হোম ডেলিভারি',
    ],
    ctaLabel: 'মসলা কালেকশন দেখুন',
    targetCategory: 'ground_masala',
    imageUrl: '/src/assets/images/hero_pure_spices_masala_1795854008120.jpg',
    imageAlt: 'পিতল ও মাটির বাটিতে খাঁটি হলুদ গুঁড়ো, কাশ্মীরি লঙ্কা, সবুজ এলাচ, দারচিনি, লবঙ্গ ও জিরা',
    fallbackKey: 'ground_masala',
    isActive: true,
  },
  {
    id: 'slide-premium-dry-fruits',
    order: 2,
    tabLabel: 'প্রিমিয়াম ড্রাই ফ্রুটস',
    kicker: 'হাতে বাছাই করা গ্রেড-এ মান · কাশ্মীর, গোয়া ও ক্যালিফোর্নিয়া',
    headline: 'বাছাই করা কাজু, কাঠবাদাম, আখরোট ও ইরানি পেস্তার সম্ভার',
    description:
      'মচমচে W240 গোটা কাজু, ক্যালিফোর্নিয়া আমন্ড, কাশ্মীরি আখরোট গিরি ও রোস্টেড পেস্তা — এয়ার-টাইট প্যাকে সরাসরি বাড়িতে।',
    highlights: [
      'হাতে বাছাই করা প্রিমিয়াম গ্রেড বাদাম',
      'মচমচে ও সতেজ এয়ার-টাইট প্যাক',
      'সরাসরি UPI বা COD পেমেন্ট সুবিধা',
    ],
    ctaLabel: 'ড্রাই ফ্রুটস দেখুন',
    targetCategory: 'dry_fruits',
    imageUrl: '/src/assets/images/hero_premium_dry_fruits_1795899103567.jpg',
    imageAlt: 'পিতল ও মাটির বাটিতে প্রিমিয়াম কাজু, কাঠবাদাম, আখরোট, পেস্তা, সোনালি কিশমিশ ও খেজুর',
    fallbackKey: 'dry_fruits',
    isActive: true,
  },
  {
    id: 'slide-dates-raisins-figs',
    order: 3,
    tabLabel: 'খেজুর, কিশমিশ ও বীজ',
    kicker: 'প্রাকৃতিক পুষ্টি ও স্বাদ · প্রতিদিন সুস্থ থাকার সঙ্গী',
    headline: 'রসালো মেদজুল খেজুর, আফগানি ডুমুর ও সুপারফুড সিডস মিক্স',
    description:
      'উৎসবের মিষ্টান্ন বা প্রতিদিনের পুষ্টিকর নাশতার জন্য নরম মেদজুল খেজুর, সোনালি কিশমিশ, আঞ্জির ও প্রোটিনসমৃদ্ধ বীজ।',
    highlights: [
      'নরম ও রসালো প্রিমিয়াম মেদজুল খেজুর',
      'ফাইবারসমৃদ্ধ আফগানি আঞ্জির ও কিশমিশ',
      'চিয়া, তিসি ও কুমড়ো বীজের স্বাস্থ্যকর মিক্স',
    ],
    ctaLabel: 'খেজুর ও কিশমিশ দেখুন',
    targetCategory: 'dates_raisins',
    imageUrl: '/src/assets/images/hero_spice_dryfruit_collection_1795899105414.jpg',
    imageAlt: 'কাঠের ট্রে ও পিতলের বাটিতে সবুজ এলাচ, দারচিনি, জাফরানের পাশে কাজু, কাঠবাদাম, খেজুর, ডুমুর ও বীজ',
    fallbackKey: 'dates_raisins',
    isActive: true,
  },
];
