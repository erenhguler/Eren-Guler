import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import { signupAction } from "@/lib/actions";
import { Mark } from "@/app/page";

export default function SignupPage() {
  return (
    <main className="min-h-screen grid place-items-center px-5 py-16">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center gap-2.5 mb-10">
          <Mark />
          <span className="font-semibold tracking-tight">Riposte</span>
        </Link>
        <AuthForm mode="signup" action={signupAction} />
      </div>
    </main>
  );
}
