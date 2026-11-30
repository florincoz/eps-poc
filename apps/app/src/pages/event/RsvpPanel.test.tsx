import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/api-client';
import { getAttendance, updateAttendance } from '../../api/events-api';
import { useSession } from '../../session/SessionProvider';
import { daysFromNow, upcomingEventDetails } from '../../test-support/event-fixture';
import { sessionStub, signedInSession } from '../../test-support/session-stub';
import { RsvpPanel } from './RsvpPanel';

vi.mock('../../api/events-api', () => ({
  getAttendance: vi.fn(),
  updateAttendance: vi.fn(),
  likeEvent: vi.fn(),
  unlikeEvent: vi.fn(),
}));
vi.mock('../../session/SessionProvider', () => ({ useSession: vi.fn() }));

const onParticipationChanged = vi.fn().mockResolvedValue(undefined);

function renderPanel(event = upcomingEventDetails()) {
  return render(<RsvpPanel event={event} onParticipationChanged={onParticipationChanged} />);
}

beforeEach(() => {
  onParticipationChanged.mockClear();
});

describe('RsvpPanel', () => {
  it('asks signed-out visitors to sign in for this event', () => {
    const session = sessionStub();
    vi.mocked(useSession).mockReturnValue(session);
    renderPanel();
    expect(screen.getByText('30 of 40 spots left')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Sign in to reserve a spot/ }));
    expect(session.requestSignIn).toHaveBeenCalledWith(expect.objectContaining({ eventId: 'event-1' }));
    expect(getAttendance).not.toHaveBeenCalled();
  });

  it('loads the current reply and saves a new one', async () => {
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    vi.mocked(getAttendance).mockResolvedValue({ status: null });
    vi.mocked(updateAttendance).mockResolvedValue({ status: 'attending' });
    renderPanel();
    await screen.findByText('Will you be there?');
    fireEvent.click(screen.getByRole('button', { name: /I’m going/ }));
    await screen.findByText('You are going');
    expect(updateAttendance).toHaveBeenCalledWith('event-1', 'attending', 'test-token');
    expect(onParticipationChanged).toHaveBeenCalled();
  });

  it('explains clearly when the event filled up before the reply was saved', async () => {
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    vi.mocked(getAttendance).mockResolvedValue({ status: null });
    vi.mocked(updateAttendance).mockRejectedValue(new ApiError(409, 'Event is full'));
    renderPanel();
    await screen.findByText('Will you be there?');
    fireEvent.click(screen.getByRole('button', { name: /I’m going/ }));
    await screen.findByText('This event is full');
    await waitFor(() => expect((screen.getByRole('button', { name: /I’m going/ }) as HTMLButtonElement).disabled).toBe(true));
  });

  it('shows a fully booked event as full, but still lets guests decline', async () => {
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    vi.mocked(getAttendance).mockResolvedValue({ status: null });
    renderPanel(upcomingEventDetails({ attendeeCount: 40 }));
    await screen.findByText('This event is full');
    expect(screen.getByText('Fully booked')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Can’t make it/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('closes reservations once the event has ended', () => {
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    vi.mocked(getAttendance).mockResolvedValue({ status: 'attending' });
    renderPanel(upcomingEventDetails({ startsAt: daysFromNow(-2), endsAt: daysFromNow(-1.9) }));
    expect(screen.getByText('This event has ended')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /I’m going/ })).toBeNull();
  });
});
