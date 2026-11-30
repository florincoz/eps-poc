export type ToastTone = 'success' | 'info' | 'error';

export interface ToastInterface {
  id: number;
  message: string;
  tone: ToastTone;
}
