import { useCallback, useEffect, useRef, useState } from "react";

export interface ToastState {
  msg: string;
  isError: boolean;
  show: boolean;
}

export function useToast() {
  const [toastState, setToastState] = useState<ToastState>({
    msg: "",
    isError: false,
    show: false,
  });
  const timer = useRef<number | undefined>(undefined);

  const toast = useCallback((msg: string, isError = false) => {
    setToastState({ msg, isError, show: true });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => setToastState((t) => ({ ...t, show: false })),
      4200,
    );
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { toastState, toast };
}
