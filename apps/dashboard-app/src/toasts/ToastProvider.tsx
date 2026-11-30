import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { CheckIcon, InfoIcon, WarningIcon } from '../components/Icons';
import type { ToastInterface, ToastTone } from './interfaces/toast.interface';

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => undefined);

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastInterface[]>([]);

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextToastId++;
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4200);
  }, []);

  const value = useMemo(() => showToast, [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.tone}`}>
            <span className="toast__icon" aria-hidden="true">
              {toast.tone === 'success' ? <CheckIcon /> : toast.tone === 'error' ? <WarningIcon /> : <InfoIcon />}
            </span>
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
