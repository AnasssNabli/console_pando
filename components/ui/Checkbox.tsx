'use client';

import { Check } from 'lucide-react';
import { ReactNode } from 'react';

interface CheckboxProps {
  id: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: string | ReactNode;
  required?: boolean;
  className?: string;
}

export default function Checkbox({
  id,
  checked = false,
  onChange,
  label,
  required = false,
  className = '',
}: CheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={`flex items-center gap-3 cursor-pointer group ${className}`}
    >
      <div className="relative">
        <input
          type="checkbox"
          id={id}
          checked={checked}
          onChange={(e) => onChange?.(e.target.checked)}
          required={required}
          className="sr-only"
        />
        <div
          className={`w-5 h-5 rounded-md transition-all duration-300 flex items-center justify-center ${
            checked
              ? 'bg-primary border-2 border-primary'
              : 'bg-white/5 border-2 border-white/20 group-hover:border-primary/50'
          }`}
        >
          <Check
            className={`w-full h-full text-white p-0.5 transition-transform duration-200 ${
              checked ? 'scale-100' : 'scale-0'
            }`}
            strokeWidth={3}
          />
        </div>
      </div>
      {label && (
        typeof label === 'string' ? (
          <span className="text-sm text-gray-400 group-hover:text-gray-300 transition-colors select-none">
            {label}
          </span>
        ) : (
          <div className="group-hover:text-gray-300 transition-colors select-none">
            {label}
          </div>
        )
      )}
    </label>
  );
}

