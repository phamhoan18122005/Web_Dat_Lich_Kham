import React, { useRef } from 'react';
import { formatDateVN } from '../services/scheduleRules';

interface DateInputProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  showIcon?: boolean;
}

/** Truong nhap ngay co giao dien thong nhat. */
export const DateInput: React.FC<DateInputProps> = ({
  value,
  onChange,
  min,
  max,
  disabled = false,
  className = 'h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm tabular-nums',
  placeholder = 'dd/mm/yyyy',
  showIcon = true,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const openPicker = () => {
    if (disabled) return;
    try {
      inputRef.current?.showPicker?.();
    } catch {
      inputRef.current?.focus();
    }
  };

  return (
    <div
      className={`relative flex items-center justify-between select-none ${className} ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <span
        className={`tabular-nums truncate ${
          value ? '' : 'text-on-surface-variant'
        }`}
      >
        {value ? formatDateVN(value) : placeholder}
      </span>
      {showIcon && (
        <span className="material-symbols-outlined text-[18px] text-outline ml-2 shrink-0 pointer-events-none">
          calendar_today
        </span>
      )}
      <input
        ref={inputRef}
        type="date"
        lang="vi"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onClick={openPicker}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        aria-label={placeholder}
      />
    </div>
  );
};
