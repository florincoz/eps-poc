import type { MissionControlCommand, MissionControlSnapshotInterface } from '../../../../libs/common/src/mission-control';
import { requestJson } from './api-client';

export function getMissionControl(accessToken: string, signal?: AbortSignal) {
  return requestJson<MissionControlSnapshotInterface>('/mission-control', { accessToken, signal });
}

export function sendMissionControlCommand(accessToken: string, command: MissionControlCommand, signal?: AbortSignal) {
  return requestJson<MissionControlSnapshotInterface>('/mission-control/commands', {
    accessToken, method: 'POST', body: { command }, signal,
  });
}
