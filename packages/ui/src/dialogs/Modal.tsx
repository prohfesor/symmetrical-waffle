import React, { useId, useLayoutEffect, useRef } from "react";

export interface ModalProps {
  title: string;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * A dialog over the editor. The browser's own modal <dialog> keeps the focus inside, makes the rest of the
 * page inert and gives the focus back at the end; Esc or a click outside closes it.
 */
export function Modal({ title, onClose, className = "", children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal ${className}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // it closes by no longer being rendered
        onClose();
      }}
      // The dialog itself is only hit outside its content. A press inside that is released outside (selecting text) doesn't count.
      onPointerDown={(e) => (pressedOutside.current = e.target === e.currentTarget)}
      onClick={(e) => pressedOutside.current && e.target === e.currentTarget && onClose()}
    >
      <div className="modal-content">
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
