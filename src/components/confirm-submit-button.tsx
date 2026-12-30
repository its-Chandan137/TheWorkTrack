"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";

type Props = ComponentProps<"button"> & {
  confirmMessage: string;
  pendingLabel?: string;
};

export function ConfirmSubmitButton({ confirmMessage, pendingLabel, children, onClick, ...props }: Props) {
  const { pending } = useFormStatus();
  return (
    <button
      {...props}
      type="submit"
      disabled={pending || props.disabled}
      onClick={(e) => {
        if (!window.confirm(confirmMessage)) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    >
      {pending ? (pendingLabel ?? "Working...") : children}
    </button>
  );
}
