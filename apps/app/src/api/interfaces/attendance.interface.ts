export type AttendanceStatus = 'attending' | 'declined';

export interface AttendanceInterface {
  status: AttendanceStatus | null;
}
