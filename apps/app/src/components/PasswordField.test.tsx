import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { PasswordField } from './PasswordField';

function Harness() {
  const [value, setValue] = useState('');
  return <PasswordField label="Password" value={value} onChange={setValue} autoComplete="new-password" showStrength />;
}

describe('PasswordField', () => {
  it('counts down to the minimum length, then rates strength', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Password');
    expect(screen.getByText('At least 12 characters')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'short' } });
    expect(screen.getByText('7 more characters')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'orbit-visitor-2026-test' } });
    expect(screen.getByText('Strong')).toBeTruthy();
  });

  it('toggles password visibility', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Password') as HTMLInputElement;
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.type).toBe('text');
  });
});
