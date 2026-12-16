import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function CoffeeTypeDialog({
  title,
  busy,
  onClose,
  children,
}: {
  title: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={headingId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-cream-light p-6 text-forest border border-gold/30 backdrop:bg-forest/80"
      style={{ width: "calc(100% - 2rem)" }}
    >
      <div className="flex items-start justify-between gap-4 mb-5">
        <h2 id={headingId} className="font-serif text-2xl font-bold">
          {title}
        </h2>
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          aria-label="Cerrar ventana"
          className="p-2 rounded-full hover:bg-cream-dark disabled:opacity-50"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
