"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { changePassword, destroySession, getSessionUser, signIn } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/client-ip";

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export type SignInState = { error?: string };

export async function signInAction(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  /**
   * Tighter than the customer limit, and deliberately so: these accounts read
   * every order, address and payment record in the business. Keyed on IP and
   * on the account being targeted, so spraying one password across many
   * addresses is throttled as well as brute-forcing one address.
   */
  const ip = await getClientIp();
  const target = String(formData.get("email") ?? "").trim().toLowerCase();

  for (const key of [`admin-signin:ip:${ip}`, `admin-signin:acct:${target}`]) {
    const limit = await rateLimit(key, { limit: 5, windowMs: 15 * 60 * 1000 });
    if (!limit.ok) {
      return { error: "Too many attempts. Please wait a few minutes." };
    }
  }

  const parsed = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  // One message for every failure mode. Distinguishing "no such user" from
  // "wrong password" tells an attacker which addresses are worth attacking.
  if (!parsed.success) return { error: "Check your email and password." };

  const result = await signIn(parsed.data.email, parsed.data.password);
  if (!result.ok) return { error: "Check your email and password." };

  redirect("/admin");
}

export async function signOutAction() {
  await destroySession();
  redirect("/admin/sign-in");
}

export type PasswordState = { error?: string; saved?: boolean };

const passwordSchema = z.object({
  current: z.string().min(1, "Enter your current password."),
  // Twelve, matching the command-line account script: this account can read
  // every order and address in the business.
  next: z.string().min(12, "Use at least 12 characters."),
  confirm: z.string(),
});

/** Any signed-in role may change their own password; no permission needed. */
export async function changePasswordAction(
  _prev: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const current = await getSessionUser();
  if (!current) redirect("/admin/sign-in");

  // Throttled per account: the form checks the current password, so without a
  // cap an open session would be a place to guess it.
  const limit = await rateLimit(`admin-password:${current.id}`, {
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!limit.ok) return { error: "Too many attempts. Please wait a few minutes." };

  const parsed = passwordSchema.safeParse({
    current: formData.get("current"),
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check these fields." };
  }
  if (parsed.data.next !== parsed.data.confirm) {
    return { error: "The two new passwords do not match." };
  }
  if (parsed.data.next === parsed.data.current) {
    return { error: "Choose a password different from the current one." };
  }

  const result = await changePassword(current.id, parsed.data.current, parsed.data.next);
  if (!result.ok) return { error: "The current password is not right." };

  return { saved: true };
}
