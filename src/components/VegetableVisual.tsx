import { useEffect, useState } from 'react';

interface VegetableVisualProps {
  imageUrl?: string;
  illustrationKey?: string;
  nameBn: string;
  className?: string;
}

function BotanicalIllustration({ kind, label }: { kind: string; label: string }) {
  switch (kind) {
    case 'dry_fruits':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={label}>
          <rect width="320" height="240" fill="#F5F3EE" />
          <ellipse cx="160" cy="186" rx="92" ry="14" fill="#E6E0D5" />
          {/* Wooden bowl of almonds & cashews */}
          <path d="M84 134 C84 176, 236 176, 236 134 Z" fill="#8C5A2B" stroke="#5E3A18" strokeWidth="2.5" />
          <ellipse cx="160" cy="134" rx="76" ry="18" fill="#A6713E" stroke="#5E3A18" strokeWidth="2.5" />
          <ellipse cx="128" cy="122" rx="18" ry="11" transform="rotate(-18 128 122)" fill="#D9A86C" stroke="#8C5A2B" strokeWidth="2" />
          <ellipse cx="162" cy="116" rx="19" ry="11" transform="rotate(10 162 116)" fill="#EFE2C6" stroke="#A68B5B" strokeWidth="2" />
          <ellipse cx="194" cy="124" rx="17" ry="10" transform="rotate(22 194 124)" fill="#C68642" stroke="#7A491C" strokeWidth="2" />
          <ellipse cx="148" cy="132" rx="15" ry="9" fill="#9BB36F" stroke="#5B7336" strokeWidth="1.8" />
        </svg>
      );
    case 'dates_raisins':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={label}>
          <rect width="320" height="240" fill="#F5F2EC" />
          <ellipse cx="160" cy="186" rx="90" ry="13" fill="#E5DDD0" />
          {/* Medjool dates & golden raisins */}
          <ellipse cx="128" cy="126" rx="34" ry="20" transform="rotate(-14 128 126)" fill="#5C2E14" stroke="#3D1C0A" strokeWidth="2.5" />
          <path d="M106 122 C122 114, 140 116, 152 124" fill="none" stroke="#8F532E" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="186" cy="132" rx="32" ry="19" transform="rotate(16 186 132)" fill="#6E3819" stroke="#3D1C0A" strokeWidth="2.5" />
          <circle cx="152" cy="158" r="10" fill="#D49A2A" stroke="#9A6B14" strokeWidth="2" />
          <circle cx="176" cy="162" r="9" fill="#E0AD3B" stroke="#9A6B14" strokeWidth="2" />
          <circle cx="132" cy="162" r="8.5" fill="#C98A1E" stroke="#8C5D0E" strokeWidth="2" />
        </svg>
      );
    case 'whole_masala':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={label}>
          <rect width="320" height="240" fill="#F4F2EC" />
          <ellipse cx="160" cy="186" rx="92" ry="14" fill="#E5DFD4" />
          {/* Cinnamon sticks & green cardamom pods */}
          <rect x="86" y="110" width="144" height="18" rx="9" transform="rotate(-12 158 119)" fill="#8C4A22" stroke="#592C11" strokeWidth="2.5" />
          <rect x="92" y="132" width="140" height="17" rx="8.5" transform="rotate(8 162 140)" fill="#A35A2C" stroke="#592C11" strokeWidth="2.5" />
          <ellipse cx="118" cy="162" rx="14" ry="9" transform="rotate(-20 118 162)" fill="#6A8E4E" stroke="#3E5C2A" strokeWidth="2" />
          <ellipse cx="154" cy="168" rx="14" ry="9" transform="rotate(12 154 168)" fill="#7DA35D" stroke="#3E5C2A" strokeWidth="2" />
          <circle cx="192" cy="164" r="6" fill="#2E2A27" />
          <circle cx="208" cy="158" r="5.5" fill="#2E2A27" />
        </svg>
      );
    case 'nuts_seeds':
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={label}>
          <rect width="320" height="240" fill="#F3F4F0" />
          <ellipse cx="160" cy="186" rx="88" ry="13" fill="#E2E5DE" />
          {/* Pumpkin seeds, chia & mixed nuts bowl */}
          <path d="M90 134 C90 174, 230 174, 230 134 Z" fill="#3D5A45" stroke="#233829" strokeWidth="2.5" />
          <ellipse cx="160" cy="134" rx="70" ry="17" fill="#5A7D63" stroke="#233829" strokeWidth="2.5" />
          <ellipse cx="132" cy="126" rx="14" ry="8" transform="rotate(-24 132 126)" fill="#8FB876" stroke="#4D7339" strokeWidth="2" />
          <ellipse cx="166" cy="122" rx="15" ry="9" transform="rotate(14 166 122)" fill="#DFBA86" stroke="#996F3C" strokeWidth="2" />
          <ellipse cx="194" cy="130" rx="13" ry="7.5" transform="rotate(-10 194 130)" fill="#77A35D" stroke="#4D7339" strokeWidth="2" />
          <circle cx="152" cy="136" r="4" fill="#3B3530" />
          <circle cx="176" cy="136" r="4" fill="#3B3530" />
        </svg>
      );
    case 'ground_masala':
    case 'masala':
    default:
      return (
        <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={label}>
          <rect width="320" height="240" fill="#F5F3EE" />
          <ellipse cx="160" cy="184" rx="94" ry="14" fill="#E6E0D5" />
          <path d="M88 134 C88 176, 232 176, 232 134 Z" fill="#C97B2B" stroke="#8C4E12" strokeWidth="2.5" />
          <ellipse cx="160" cy="134" rx="72" ry="18" fill="#E3A328" stroke="#8C4E12" strokeWidth="2.5" />
          <path d="M112 132 C136 96, 184 96, 208 132 Z" fill="#D98A1C" />
          <circle cx="144" cy="122" r="5" fill="#B5382A" />
          <circle cx="168" cy="116" r="4.5" fill="#6E3B18" />
          <circle cx="182" cy="126" r="5" fill="#4B6E3A" />
        </svg>
      );
  }
}

export function VegetableVisual({
  imageUrl,
  illustrationKey = 'ground_masala',
  nameBn,
  className = '',
}: VegetableVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={nameBn}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return <BotanicalIllustration kind={illustrationKey} label={nameBn} />;
}
