import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'error' | 'sage' | 'amber' | 'mist' | 'slate' | 'neutral' | 'teal' | 'navy' | 'gray' | 'blue' | 'pink';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
}) => {
  const variants: Record<string, string> = {
    sage: 'bg-[#DCE6E2] text-[#2F4E3E] border-[#C1D2C9]',
    amber: 'bg-[#FBF4EB] text-[#8A5E2E] border-[#E7CFAF]',
    mist: 'bg-[#EEF3F1] text-[#192D35] border-[#D5E1DC]',
    slate: 'bg-[#192D35] text-[#F4F2EA] border-[#192D35]',
    neutral: 'bg-[#FAF9F5] text-[#66746F] border-[#DDDAD0]',
    success: 'bg-[#E6EFEA] text-[#2B5D42] border-[#C5DBC8]',
    warning: 'bg-[#FBF4EB] text-[#8A5E2E] border-[#E7CFAF]',
    error: 'bg-[#F9EAEA] text-[#9A3434] border-[#E8C5C5]',
    // Legacy aliases mapped cleanly into the Calm Academic Intelligence palette
    teal: 'bg-[#DCE6E2] text-[#2F4E3E] border-[#C1D2C9]',
    blue: 'bg-[#DCE6E2] text-[#192D35] border-[#C1D2C9]',
    pink: 'bg-[#FBF4EB] text-[#8A5E2E] border-[#E7CFAF]',
    navy: 'bg-[#EEF3F1] text-[#192D35] border-[#D5E1DC]',
    gray: 'bg-[#FAF9F5] text-[#66746F] border-[#DDDAD0]',
  };

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-0.5',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium rounded-md border tracking-tight ${variants[variant] || variants.neutral} ${sizes[size]} ${className}`}
    >
      {children}
    </span>
  );
};
