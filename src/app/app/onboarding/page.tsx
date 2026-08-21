import { redirect } from "next/navigation";
import { currentPrincipal } from "@/lib/auth";
import { saveProfileAction } from "@/lib/actions";
import ProfileForm from "@/components/ProfileForm";

export default async function OnboardingPage() {
  const p = await currentPrincipal();
  if (!p) redirect("/login");
  if (p.org.onboardedAt) redirect("/app");

  return (
    <div className="mx-auto max-w-xl px-5 py-14">
      <span className="pill mb-5">Step 1 of 2</span>
      <h1 className="h-display text-3xl mb-2">First, who are you?</h1>
      <p className="text-[var(--color-muted)] mb-8 leading-relaxed">
        Every battlecard is written as <em>you</em> versus <em>them</em>. The more precisely you
        describe your own position, the sharper the objection handling comes back.
      </p>
      <ProfileForm action={saveProfileAction} org={p.org} submitLabel="Continue →" />
    </div>
  );
}
