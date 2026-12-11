import React from 'react';

interface CivicGuideMarkProps {
  className?: string;
}

/**
 * Minimal architectural emblem for SamadhanPoint's Civic Guide.
 * Clean geometric compass-star mark inside a refined hairline ring — no mic badge or clutter.
 */
export const CivicGuideMark: React.FC<CivicGuideMarkProps> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Refined outer architectural ring */}
    <circle
      cx="12"
      cy="12"
      r="9.75"
      stroke="currentColor"
      strokeOpacity="0.28"
      strokeWidth="1.25"
    />
    {/* Crisp 4-point civic guidance star */}
    <path
      d="M12 4.4C12.55 8.85 15.15 11.45 19.6 12C15.15 12.55 12.55 15.15 12 19.6C11.45 15.15 8.85 12.55 4.4 12C8.85 11.45 11.45 8.85 12 4.4Z"
      fill="currentColor"
    />
    {/* Warm bronze center anchor */}
    <circle cx="12" cy="12" r="2.1" fill="#c79e61" />
  </svg>
);
