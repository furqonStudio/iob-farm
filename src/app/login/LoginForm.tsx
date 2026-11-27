"use client";
import { useActionState } from "react";
import { login } from "../actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="card space-y-4 p-5">
      <label className="block">
        <span className="label">Nama pengguna</span>
        <input id="username" name="username" className="input" autoComplete="username" required autoCapitalize="none" />
      </label>
      <label className="block">
        <span className="label">Kata sandi</span>
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
      </label>
      {state?.error ? <p role="alert" className="text-sm text-bad">{state.error}</p> : null}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Masuk…" : "Masuk"}</button>
    </form>
  );
}
