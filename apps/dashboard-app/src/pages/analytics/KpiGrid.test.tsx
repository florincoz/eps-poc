import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KpiTile } from './KpiGrid';

describe('KpiTile', () => {
  it('shows the value, the change and a secondary figure', () => {
    render(
      <KpiTile metric="rsvps" value={150} previousValue={100} secondary={{ label: 'Per detail view', value: '12%' }} colorIndex={0} />,
    );
    expect(screen.getByText('Reservations')).toBeTruthy();
    expect(screen.getByText('150')).toBeTruthy();
    expect(screen.getByText(/\+50%/).className).toContain('is-good');
    expect(screen.getByText('12%')).toBeTruthy();
  });

  it('treats a rise in declines as bad news', () => {
    render(<KpiTile metric="declines" value={20} previousValue={10} colorIndex={0} />);
    expect(screen.getByText(/\+100%/).className).toContain('is-bad');
  });

  it('leaves the change out when there is nothing to compare with', () => {
    render(<KpiTile metric="searches" value={42} colorIndex={0} />);
    expect(screen.queryByTitle('Compared with the previous period of the same length')).toBeNull();
  });
});
