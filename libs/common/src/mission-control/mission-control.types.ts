export const missionControlCommands = ['start', 'pause', 'reset', 'bots', 'outage', 'spike'] as const;
export type MissionControlCommand = typeof missionControlCommands[number];
export type MissionControlIncident = Extract<MissionControlCommand, 'bots' | 'outage' | 'spike'>;
export type MissionControlStatus = 'ready' | 'running' | 'paused' | 'completed';
