import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoaderProps {
  label?: string;
  className?: string;
}

export const Loader: React.FC<LoaderProps> = ({
  label = 'Loading...',
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center py-12 px-6 text-center ${className}`}>
      <div className="w-10 h-10 rounded-full bg-[#DCE6E2]/60 flex items-center justify-center mb-3">
        <Loader2 className="w-5 h-5 text-[#192D35] animate-spin" />
      </div>
      <p className="text-sm font-medium text-[#66746F]">{label}</p>
    </div>
  );
};

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-lg bg-[#E6E3DA] ${className}`} />
);
