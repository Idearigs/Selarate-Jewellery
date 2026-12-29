import { redirect } from "next/navigation";
import { Topbar } from "@/components/admin/topbar";
import { PasswordForm } from "@/components/admin/password-form";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Your own account. Open to every role — unlike Settings, which is owner only —
 * because everyone who can sign in must be able to change their own password.
 * Until this page existed the only way to do that was the command-line script,
 * which the production image does not ship.
 */
export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/sign-in");

  return (
    <>
      <Topbar title="Your account" meta={`${user.email} · ${user.role}`} />
      <div className="flex-1 overflow-y-auto">
        <PasswordForm />
      </div>
    </>
  );
}
