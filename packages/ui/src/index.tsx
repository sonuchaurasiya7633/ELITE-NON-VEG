import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  children,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#D32323] text-white hover:bg-[#A91818] focus:ring-[#D32323]',
    secondary: 'bg-[#141518] text-white hover:bg-[#22242A] focus:ring-[#141518]',
    outline: 'border border-[#E2E6EC] bg-white text-[#141518] hover:bg-[#F6F7F9] focus:ring-[#D32323]',
    ghost: 'bg-transparent text-[#141518] hover:bg-[#F6F7F9] focus:ring-[#E2E6EC]',
    danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B] focus:ring-[#B91C1C]',
  };
  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
};

export interface BadgeProps {
  tone?: 'default' | 'red' | 'green' | 'amber' | 'blue' | 'slate';
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'default', children, className = '' }) => {
  const tones = {
    default: 'bg-[#F6F7F9] text-[#141518] border border-[#E2E6EC]',
    red: 'bg-[#FFF1F1] text-[#B91C1C] border border-[#FECACA]',
    green: 'bg-[#E7F7EE] text-[#136F3A] border border-[#BBF7D0]',
    amber: 'bg-[#FFF5E5] text-[#9A5B00] border border-[#FDE68A]',
    blue: 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]',
    slate: 'bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-xl border border-[#E2E6EC] bg-white shadow-xs ${className}`}>{children}</div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-6 w-full' }) => (
  <div className={`animate-pulse rounded-lg bg-[#E2E6EC]/70 ${className}`} />
);

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E6EC] bg-white px-6 py-12 text-center">
    <h3 className="text-base font-semibold text-[#141518]">{title}</h3>
    {description && <p className="mt-1 max-w-md text-sm text-[#64748B]">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, size = 'lg', children }) => {
  if (!open) return null;
  const maxW = size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-md';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className={`w-full ${maxW} max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col`}>
        <div className="flex items-center justify-between border-b border-[#E2E6EC] px-6 py-4">
          <h3 className="text-base font-semibold text-[#141518]">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F6F7F9] hover:text-[#141518] cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
};

export * from './LiveMap.js';
export { loadGoogleMaps } from './loadGoogleMaps.js';
