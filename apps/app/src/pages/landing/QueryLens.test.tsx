import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { eventSummary } from '../../test-support/event-fixture';
import { QueryLens } from './QueryLens';

describe('QueryLens', () => {
  it('marks words found in results as literal and the rest as matched by meaning', () => {
    render(<QueryLens query="cozy jazz with mellow tunes" events={[eventSummary({ description: 'A cozy jazz trio' })]} />);
    expect(screen.getByText('jazz').className).toContain('lens__term--literal');
    expect(screen.getByText('cozy').className).toContain('lens__term--literal');
    expect(screen.getByText('mellow').className).toContain('lens__term--semantic');
    expect(screen.getByText('with').className).toContain('lens__filler');
  });
});
