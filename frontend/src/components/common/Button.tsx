import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'sage' | 'amber' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#192D35]/40 focus-visible:ring-offset-1 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer select-none';

  const variants = {
    primary: 'bg-[#192D35] hover:bg-[#233D47] text-white border border-[#192D35]',
    secondary: 'bg-[#DCE6E2] hover:bg-[#CBDAD4] text-[#192D35] border border-[#C6D5CF]',
    sage: 'bg-[#A9BDAE] hover:bg-[#97AF9D] text-[#192D35] border border-[#96AC9B]',
    amber: 'bg-[#D6A875] hover:bg-[#C99862] text-[#192D35] border border-[#C59660]',
    outline: 'bg-white hover:bg-[#FAF9F5] text-[#192D35] border border-[#DDDAD0] hover:border-[#A9BDAE]',
    danger: 'bg-[#A63A3A] hover:bg-[#8E2F2F] text-white border border-[#A63A3A]',
    ghost: 'bg-transparent hover:bg-[#DCE6E2]/55 text-[#66746F] hover:text-[#192D35]',
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2 gap-2',
    lg: 'text-sm px-5 py-2.5 gap-2',
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : leftIcon}
      {children}
      {!isLoading && rightIcon}
    </button>
  );
};
