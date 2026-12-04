"use client";

import {
  useEffect,
  useId,
  useRef,
  type FormEventHandler,
  type ReactNode,
} from "react";

export function FormField({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <label>
      <span className="input-label">{label}</span>
      {children}
    </label>
  );
}

type FormModalProps = {
  context: string;
  title: string;
  children: ReactNode;
  submitLabel: string;
  disabled?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
};

export function FormModal({
  context,
  title,
  children,
  submitLabel,
  disabled,
  onSubmit,
  onClose,
}: FormModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="form-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <header className="modal-header">
          <div>
            <span className="eyebrow">{context}</span>
            <h2 id={titleId}>{title}</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Fechar"
          >
            ×
          </button>
        </header>
        <form className="modal-form" onSubmit={onSubmit}>
          {children}
          <div className="form-actions">
            <button type="submit" className="button" disabled={disabled}>
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
