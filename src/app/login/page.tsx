import { LoginForm } from "./LoginForm";
import Link from "next/link";
import { isDemo } from "@/lib/mode";
import { AKUN_DEMO } from "@/db/demo-seed";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <h1 className="h1">IOB Kebun</h1>
        <p className="mt-1 mb-6 text-sm text-muted">Masuk dengan akun pribadi Anda. Satu akun untuk satu orang.</p>
        {isDemo() ? (
          <p className="mb-4 rounded-md border border-line bg-surface-2 p-3 text-xs text-muted">
            Mode demo dengan data contoh. Akun: <span className="font-medium text-fg">{AKUN_DEMO}</span>
          </p>
        ) : null}
        <LoginForm />
        <p className="mt-6 text-xs text-muted">
          Data pribadi diproses sesuai UU No. 27/2022 tentang Pelindungan Data Pribadi. <Link className="underline" href="/privasi">Kebijakan privasi</Link>
        </p>
      </div>
    </main>
  );
}
