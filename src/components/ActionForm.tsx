"use client";
import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/data";

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
  resetOnOk?: boolean;
  danger?: boolean;
  small?: boolean;
};

export function ActionForm({ action, children, submit = "Simpan", className, resetOnOk = true, danger, small }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnOk) ref.current?.reset();
  }, [state, resetOnOk]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={`btn ${danger ? "btn-danger" : "btn-primary"} ${small ? "btn-sm" : ""}`}>
          {pending ? "Menyimpan…" : submit}
        </button>
        {state?.error ? <p role="alert" className="text-sm text-bad">{state.error}</p> : null}
        {state?.ok ? <p role="status" className="text-sm text-ok">{state.ok}</p> : null}
      </div>
    </form>
  );
}
