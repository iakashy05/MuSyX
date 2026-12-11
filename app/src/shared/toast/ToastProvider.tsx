import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { nextToast, runToastAction, type ActiveToast, type ToastError, type ToastEvent } from './toastModel';

function createToastStore() {
  let active: ActiveToast | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const modalHosts: symbol[] = [];

  const publish = () => listeners.forEach((listener) => listener());
  const clear = () => {
    clearTimeout(timer);
    active = null;
    publish();
  };

  const notify = (event: ToastEvent) => {
    if (AppState.currentState === 'background') return;
    const next = nextToast(active, event, Date.now());
    if (active === next) return;
    active = next;
    clearTimeout(timer);
    timer = setTimeout(clear, Math.max(0, next.expiresAt - Date.now()));
    publish();
  };

  return {
    notify,
    clear,
    run<T>(error: ToastError, work: () => Promise<T>, success?: ToastEvent | ((result: T) => ToastEvent | undefined)) {
      return runToastAction(notify, error, work, success);
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getToast(host: symbol | undefined) {
      return modalHosts[modalHosts.length - 1] === host ? active : null;
    },
    registerModal(host: symbol) {
      modalHosts.push(host);
      publish();
      return () => {
        const index = modalHosts.indexOf(host);
        if (index !== -1) modalHosts.splice(index, 1);
        publish();
      };
    },
  };
}

const ToastContext = createContext<ReturnType<typeof createToastStore> | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createToastStore);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') store.clear();
    });
    return () => {
      subscription.remove();
      store.clear();
    };
  }, [store]);
  return <ToastContext.Provider value={store}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const store = useContext(ToastContext);
  if (!store) throw new Error('useToast must be used inside ToastProvider');
  return store;
}
