import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center py-14 px-6 text-center bg-[#FAF9F5] rounded-xl border border-dashed border-[#C9C6BC] ${className}`}
    >
      <div className="w-12 h-12 rounded-xl bg-[#DCE6E2]/70 border border-[#C6D5CF] flex items-center justify-center text-[#192D35] mb-4">
        {icon}
      </div>
      <h3 className="font-heading text-base font-bold text-[#192D35] mb-1.5">{title}</h3>
      <p className="text-sm text-[#66746F] max-w-md mb-6 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
