import { useId, useState } from 'react';
import { EyeIcon, EyeOffIcon } from './Icons';

export const minimumPasswordLength = 12;

function ratePassword(password: string): number {
  if (!password) {
    return 0;
  }
  let score = password.length >= minimumPasswordLength ? 1 : 0;
  if (password.length >= 16) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^\w\s]/.test(password)) score += 1;
  return password.length < minimumPasswordLength ? 0 : Math.min(score, 4);
}

const strengthLabels = ['Too short', 'Okay', 'Good', 'Strong', 'Excellent'];

export function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  showStrength = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  showStrength?: boolean;
  hint?: string;
}) {
  const id = useId();
  const [isVisible, setIsVisible] = useState(false);
  const strength = ratePassword(value);
  const remaining = minimumPasswordLength - value.length;

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="field__control field__control--with-action">
        <input
          id={id}
          className="input"
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          minLength={showStrength ? minimumPasswordLength : 1}
          maxLength={128}
          required
        />
        <button
          type="button"
          className="field__action"
          onClick={() => setIsVisible((visible) => !visible)}
          aria-label={isVisible ? 'Hide password' : 'Show password'}
        >
          {isVisible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {showStrength && (
        <div className="password-strength" data-strength={strength}>
          <div className="password-strength__bars" aria-hidden="true">
            {[1, 2, 3, 4].map((bar) => (
              <span key={bar} className={bar <= strength ? 'is-filled' : ''} />
            ))}
          </div>
          <span className="password-strength__label">
            {value.length === 0
              ? `At least ${minimumPasswordLength} characters`
              : remaining > 0
                ? `${remaining} more character${remaining === 1 ? '' : 's'}`
                : strengthLabels[strength]}
          </span>
        </div>
      )}
      {hint && <p className="field__hint">{hint}</p>}
    </div>
  );
}
