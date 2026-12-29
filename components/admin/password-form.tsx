"use client";

import { useActionState, useEffect, useRef } from "react";
import { AdminField, MonoLabel } from "./primitives";
import { changePasswordAction, type PasswordState } from "@/app/actions/admin-auth";
import { cn } from "@/lib/cn";

/**
 * Change your own password. Same field and button treatment as Settings, so it
 * reads as part of the same back office rather than a bolted-on page.
 */
export function PasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(
    changePasswordAction,
    {},
  );
  const formRef = useRef<HTMLFormElement | null>(null);

  // Clear the fields once the change has gone through, so the new password is
  // not left sitting in the form.
  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state.saved]);

  return (
    <form ref={formRef} action={action} className="flex max-w-[420px] flex-col gap-5 p-7">
      <MonoLabel>Password</MonoLabel>

      <AdminField
        label="Current password"
        name="current"
        type="password"
        autoComplete="current-password"
        required
        span
      />
      <AdminField
        label="New password"
        name="next"
        type="password"
        autoComplete="new-password"
        minLength={12}
        required
        span
      />
      <AdminField
        label="New password again"
        name="confirm"
        type="password"
        autoComplete="new-password"
        minLength={12}
        required
        span
      />

      <p className="text-[11px] leading-[1.5] text-ink/60">
        At least 12 characters. Changing it signs this account out everywhere
        else; this device stays signed in.
      </p>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className={cn(
            "border px-[18px] py-3 text-[11px] uppercase tracking-[0.16em]",
            state.saved
              ? "border-ink bg-paper text-ink"
              : "border-ink bg-ink text-paper hover:opacity-88",
            "disabled:opacity-40",
          )}
        >
          {pending ? "Saving…" : state.saved ? "Password changed" : "Change password"}
        </button>
        {state.error && (
          <span role="alert" className="text-[12px] text-error">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}
