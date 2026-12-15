import React, { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  sizeClass?: string;
  className?: string;
  tone?: 'primary' | 'secondary' | 'neutral';
}

/** Rut gon ten thanh chu cai viet tat de hien thi trong avatar. */
function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(BS\.|ThS\.|CKI\.|CKII\.|PGS\.|TS\.)+/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Hien thi anh dai dien hoac chu viet tat ten nguoi dung. */
export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  sizeClass = 'w-10 h-10',
  className = '',
  tone = 'primary',
}) => {
  const [hasError, setHasError] = useState(false);

  const toneClass =
    tone === 'secondary'
      ? 'bg-secondary-fixed text-on-secondary-fixed'
      : tone === 'neutral'
        ? 'bg-surface-container-high text-on-surface-variant'
        : 'bg-primary-fixed text-on-primary-fixed';

  if (!src || hasError) {
    return (
      <div
        aria-label={name}
        className={`${sizeClass} ${toneClass} rounded-full flex items-center justify-center font-semibold text-sm shrink-0 select-none ${className}`}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${sizeClass} rounded-full object-cover shrink-0 bg-surface-container ${className}`}
    />
  );
};
