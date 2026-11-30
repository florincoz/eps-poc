import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/api-client';
import { likeEvent, unlikeEvent } from '../../api/events-api';
import { useSession } from '../../session/SessionProvider';
import { upcomingEventDetails } from '../../test-support/event-fixture';
import { sessionStub, signedInSession } from '../../test-support/session-stub';
import { LikeControl } from './LikeControl';

vi.mock('../../api/events-api', () => ({ likeEvent: vi.fn(), unlikeEvent: vi.fn() }));
vi.mock('../../session/SessionProvider', () => ({ useSession: vi.fn() }));

const onLikeChanged = vi.fn().mockResolvedValue(undefined);

function renderLike() {
  return render(<LikeControl event={upcomingEventDetails({ likeCount: 1 })} onLikeChanged={onLikeChanged} />);
}

describe('LikeControl', () => {
  it('asks signed-out visitors to sign in', () => {
    const session = sessionStub();
    vi.mocked(useSession).mockReturnValue(session);
    renderLike();
    expect(screen.getByText('1 like')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Like' }));
    expect(session.requestSignIn).toHaveBeenCalled();
  });

  it('only lets guests on the list like the event', () => {
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession, assignedEventIds: new Set() }));
    renderLike();
    expect((screen.getByRole('button', { name: 'Like' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Reserve a spot to like this event.')).toBeTruthy();
  });

  it('offers a way to remove an earlier like while the state is unknown', () => {
    const session = sessionStub({ session: signedInSession, assignedEventIds: new Set(['event-1']) });
    vi.mocked(useSession).mockReturnValue(session);
    renderLike();
    expect(screen.getByRole('button', { name: 'Like' }).getAttribute('aria-pressed')).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove your like' })).toBeTruthy();
  });

  it('likes the event and remembers that it is liked', async () => {
    const session = sessionStub({ session: signedInSession, assignedEventIds: new Set(['event-1']) });
    vi.mocked(useSession).mockReturnValue(session);
    vi.mocked(likeEvent).mockResolvedValue(undefined);
    renderLike();
    fireEvent.click(screen.getByRole('button', { name: 'Like' }));
    await vi.waitFor(() => expect(session.rememberLikeState).toHaveBeenCalledWith('event-1', 'liked'));
    expect(likeEvent).toHaveBeenCalledWith('event-1', 'test-token');
    expect(onLikeChanged).toHaveBeenCalled();
  });

  it('unlikes an event already known to be liked', async () => {
    const session = sessionStub({
      session: signedInSession,
      assignedEventIds: new Set(['event-1']),
      likeStates: { 'event-1': 'liked' },
    });
    vi.mocked(useSession).mockReturnValue(session);
    vi.mocked(unlikeEvent).mockResolvedValue(undefined);
    renderLike();
    fireEvent.click(screen.getByRole('button', { name: 'Liked' }));
    await vi.waitFor(() => expect(session.rememberLikeState).toHaveBeenCalledWith('event-1', 'not-liked'));
  });

  it('explains a refused like', async () => {
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession, assignedEventIds: new Set(['event-1']) }));
    vi.mocked(likeEvent).mockRejectedValue(new ApiError(403, 'Forbidden'));
    renderLike();
    fireEvent.click(screen.getByRole('button', { name: 'Like' }));
    await screen.findByText('Only guests of this event can like it. Reserve a spot first.');
  });
});
