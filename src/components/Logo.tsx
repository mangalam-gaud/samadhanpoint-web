import React, { useId } from 'react';
import { UserRole } from '../types';

interface LogoProps {
  className?: string;
  collapsed?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  showTagline?: boolean;
  onClick?: () => void;
  role?: UserRole;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'badge' | 'plain';
}

export const Logo: React.FC<LogoProps> = ({
  className = '',
  collapsed = false,
  showTagline = false,
  theme = 'auto',
  onClick,
  role,
  size = 'md',
  variant = 'plain'
}) => {
  const isExplicitDark = theme === 'dark';
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const emblemSizes = {
    xs: 'w-5 h-5',
    sm: 'w-6 h-6',
    md: 'w-7 h-7 sm:w-8 sm:h-8',
    lg: 'w-9 h-9',
    xl: 'w-11 h-11'
  };

  const fontSizes = {
    xs: 'text-[13px] font-semibold',
    sm: 'text-[14px] font-semibold',
    md: 'text-[15px] sm:text-[16px] font-bold',
    lg: 'text-lg font-bold',
    xl: 'text-xl font-bold'
  };

  const badgeBgClass = isExplicitDark
    ? 'bg-[#151311] text-[#f5f5f4] border-[#292524]'
    : 'bg-surface text-foreground border-surface-border';

  return (
    <div
      onClick={onClick}
      className={`group inline-flex items-center gap-2.5 transition-opacity duration-150 select-none ${
        variant === 'badge' ? `${badgeBgClass} px-2.5 py-1.5 rounded-lg border` : ''
      } ${
        onClick ? 'cursor-pointer hover:opacity-85' : ''
      } ${className}`}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label="SamadhanPoint"
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {/* Minimalist Architectural Obsidian & Champagne Gold Emblem */}
      <div className={`relative flex items-center justify-center ${emblemSizes[size]} shrink-0`}>
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id={`sp-housing-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#292524" />
              <stop offset="100%" stopColor="#0c0a09" />
            </linearGradient>
            <linearGradient id={`sp-gold-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#d4b98c" />
              <stop offset="100%" stopColor="#9c7c4e" />
            </linearGradient>
          </defs>

          <rect
            x="4"
            y="4"
            width="92"
            height="92"
            rx="22"
            fill={`url(#sp-housing-${id})`}
            stroke="#d4b98c"
            strokeOpacity="0.42"
            strokeWidth="1.5"
          />

          <circle
            cx="50"
            cy="50"
            r="35"
            fill="none"
            stroke="#d4b98c"
            strokeWidth="0.9"
            opacity="0.22"
          />

          <path
            d="M 27 31 C 27 18, 43 13, 57 14 C 70 15, 78 23, 78 33 C 78 44, 70 50, 58 53 C 53 54, 49 51, 48 47 C 47 43, 50 40, 54 39 C 62 37, 67 33, 67 28 C 67 22, 60 19, 53 19 C 42 19, 37 24, 37 31 C 37 35, 40 38, 47 41 L 44 49 C 34 45, 27 38, 27 31 Z"
            fill="#f6f5f0"
          />

          <path
            d="M 73 69 C 73 82, 57 87, 43 86 C 30 85, 22 77, 22 67 C 22 56, 30 50, 42 47 C 47 46, 51 49, 52 53 C 53 57, 50 60, 46 61 C 38 63, 33 67, 33 72 C 33 78, 40 81, 47 81 C 58 81, 63 76, 63 69 C 63 65, 60 62, 53 59 L 56 51 C 66 55, 73 62, 73 69 Z"
            fill={`url(#sp-gold-${id})`}
          />

          <g transform="translate(50, 48)">
            <path
              d="M 0 -13 C -8 -13, -12 -6, -12 2 C -12 10, -2 17, 0 19 C 2 17, 12 10, 12 2 C 12 -6, 8 -13, 0 -13 Z"
              fill="#111110"
              stroke="#d4b98c"
              strokeWidth="1.8"
            />
            <circle cx="0" cy="-2" r="5.5" fill="#f6f5f0" />
            <path
              d="M -2.6 -2 L -0.6 0.3 L 3 -3"
              fill="none"
              stroke="#7d6340"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>

      {!collapsed && (
        <div className="flex flex-col text-left">
          <div className="flex items-baseline leading-none whitespace-nowrap">
            <span
              className={`${fontSizes[size]} font-editorial font-semibold tracking-tight ${
                isExplicitDark ? 'text-[#f2efe9]' : 'text-foreground'
              }`}
            >
              Samadhan
            </span>
            <span
              className={`${fontSizes[size]} font-editorial italic font-medium tracking-tight ${
                isExplicitDark ? 'text-[#d4b98c]' : 'text-[#7d6340] dark:text-[#d4b98c]'
              }`}
            >
              Point
            </span>

            {role && (
              <span className="ml-2 text-[11px] font-sans font-medium text-muted-foreground">
                · {role.replace(/_/g, ' ')}
              </span>
            )}
          </div>

          {showTagline && size !== 'xs' && (
            <span
              className={`text-[10px] font-medium mt-0.5 leading-tight ${
                isExplicitDark ? 'text-[#9e9990]' : 'text-muted-foreground'
              }`}
            >
              Mumbai
            </span>
          )}
        </div>
      )}
    </div>
  );
};
