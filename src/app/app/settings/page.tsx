import { redirect } from "next/navigation";
import { currentPrincipal } from "@/lib/auth";
import { saveProfileAction } from "@/lib/actions";
import ProfileForm from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  return (
    <div className="mx-auto max-w-xl px-5 py-9">
      <h1 className="h-display text-3xl mb-2">Your positioning</h1>
      <p className="text-[var(--color-muted)] mb-8 leading-relaxed text-sm">
        Every battlecard is written against this. Sharpen it and the next regeneration gets sharper
        with it.
      </p>
      <ProfileForm action={saveProfileAction} org={p.org} submitLabel="Save" />

      <div className="hairline mt-10 pt-6">
        <h2 className="font-semibold mb-1.5">Account</h2>
        <p className="text-sm text-[var(--color-muted)]">
          Signed in as <span className="font-mono">{p.user.email}</span>
        </p>
      </div>
    </div>
  );
}
