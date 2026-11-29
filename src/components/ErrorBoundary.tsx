import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = 'একটি অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে পৃষ্ঠাটি রিলোড করুন।';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('permission') || parsed.error.includes('PERMISSION_DENIED')) {
          friendly = 'এই তথ্য দেখার বা পরিবর্তন করার অনুমতি আপনার অ্যাকাউন্টে নেই। সঠিক অ্যাকাউন্ট দিয়ে লগইন করুন।';
        } else if (parsed.error.includes('Quota exceeded')) {
          friendly = 'দৈনিক ডাটাবেস কোটা শেষ হয়েছে। আগামীকাল পুনরায় চেষ্টা করুন।';
        } else {
          friendly = parsed.error;
        }
      }
    } catch {
      if (error.message) {
        friendly = error.message;
      }
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E3E7E2] rounded-xl p-8 text-center">
            <h2 className="text-xl font-bold text-[#181A18] mb-3">সাময়িক সমস্যা হয়েছে</h2>
            <p className="text-sm text-[#4B524C] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3A] hover:bg-[#14472B] rounded-lg transition-colors whitespace-nowrap"
            >
              পৃষ্ঠা রিলোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
