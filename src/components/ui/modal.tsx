import { useEffect, useRef, type ReactNode } from 'react';

/** Native modal dialog: traps focus and closes on Escape. Mount it to open it. */
export function Modal({ title, onClose, busy = false, children }: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} aria-label={title}
      onCancel={(event) => (busy ? event.preventDefault() : onClose())}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-lg border border-border bg-card p-5 text-foreground shadow-lg backdrop:bg-black/50">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </dialog>
  );
}
