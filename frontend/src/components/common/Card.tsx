import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
  tone?: 'white' | 'ivory' | 'mist';
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  hoverable = false,
  tone = 'white',
  ...props
}) => {
  const tones = {
    white: 'bg-white border-[#DDDAD0]',
    ivory: 'bg-[#FAF9F5] border-[#E2DFD5]',
    mist: 'bg-[#DCE6E2]/50 border-[#C8D7D1]',
  };

  return (
    <div
      className={`rounded-xl border p-5 sm:p-6 transition-colors duration-150 ${tones[tone]} ${
        hoverable ? 'hover:border-[#A9BDAE] hover:bg-white cursor-pointer' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
