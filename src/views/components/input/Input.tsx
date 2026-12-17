import './input.scss';
import { forwardRef } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  endAdornment?: ReactNode;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, endAdornment, className, ...props }, ref) => {
    const input = (
      <input
        ref={ref}
        className={`input ${error ? 'input-error' : ''}`}
        {...props}
      />
    );

    return (
      <div className={`input-wrapper ${className || ''}`}>
        {label && (
          <label htmlFor={props.id} className="input-label">
            {label}
            {props.required && <span className="input-required">*</span>}
          </label>
        )}

        {endAdornment ? (
          <div className="input-with-adornment">
            {input}
            <div className="input-end-adornment">{endAdornment}</div>
          </div>
        ) : input}

        {error && <span className="input-error-message">{error}</span>}
        {helperText && !error && <span className="input-helper-text">{helperText}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;
