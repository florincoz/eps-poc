import { useEffect, useRef, useState } from 'react';
import type { MissionControlCommand, MissionControlSnapshotInterface } from '../../../../../libs/common/src/mission-control';
import { ApiError, describeError } from '../../api/api-client';
import { getMissionControl, sendMissionControlCommand } from '../../api/mission-control-api';
import { useOfficeSession } from '../../session/OfficeSessionProvider';

export function useMissionControl() {
  const { session, handleProtectedError } = useOfficeSession();
  const token = session?.accessToken;
  const [snapshot, setSnapshot] = useState<MissionControlSnapshotInterface>();
  const [connectionError, setConnectionError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pending, setPending] = useState<MissionControlCommand>();
  const action = useRef<AbortController>();
  const revision = useRef(0);

  useEffect(() => {
    if (!token) return;
    const accessToken = token;
    const connection = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      const current = revision.current;
      try {
        if (action.current) return;
        const next = await getMissionControl(accessToken, connection.signal);
        if (!connection.signal.aborted && revision.current === current) {
          setSnapshot(next);
          setConnectionError('');
        }
      } catch (error) {
        if (connection.signal.aborted || revision.current !== current || handleProtectedError(error)) return;
        setConnectionError(describeError(error));
        if (error instanceof ApiError && error.status === 403) connection.abort();
      } finally {
        if (!connection.signal.aborted) timer = setTimeout(poll, 1_000);
      }
    }

    void poll();
    return () => {
      connection.abort();
      action.current?.abort();
      action.current = undefined;
      clearTimeout(timer);
    };
  }, [token, handleProtectedError]);

  async function send(command: MissionControlCommand) {
    if (!token || action.current) return;
    revision.current += 1;
    const request = new AbortController();
    action.current = request;
    setPending(command);
    setActionError('');
    try {
      const next = await sendMissionControlCommand(token, command, request.signal);
      if (!request.signal.aborted) {
        setSnapshot(next);
        setConnectionError('');
      }
    } catch (error) {
      if (!request.signal.aborted && !handleProtectedError(error)) setActionError(describeError(error));
    } finally {
      if (!request.signal.aborted) {
        action.current = undefined;
        setPending(undefined);
      }
    }
  }

  return { snapshot, connectionError, actionError, pending, send };
}
