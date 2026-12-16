"use client";

import React, { useEffect, useState } from "react";
import { Activity, Database, ShieldCheck, UserRoundPlus } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface AdminSettingsProps {
  adminName?: string;
  adminEmail?: string;
  adminRole?: string;
}

interface ApiHealth {
  status: string;
  database: string;
  latencyMs?: number;
  version?: string;
  environment?: string;
}

export function AdminSettings({
  adminName = "Administrator",
  adminEmail = "Not set",
  adminRole = "ADMIN",
}: AdminSettingsProps) {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPhone, setNewAdminPhone] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [isCreatingAdmin, setIsCreatingAdmin] = useState(false);
  const [health, setHealth] = useState<ApiHealth | null>(null);
  const [healthError, setHealthError] = useState("");

  useEffect(() => {
    let active = true;

    fetch("/api/health")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Health check failed");
        return data;
      })
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch((error: Error) => {
        if (active) setHealthError(error.message);
      });

    return () => {
      active = false;
    };
  }, []);

  const handlePasswordChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast("Passwords do not match", "Check the new password and confirmation.", "error");
      return;
    }
    if (newPassword.length < 8) {
      showToast("Password too short", "Use at least 8 characters.", "warning");
      return;
    }

    setIsUpdating(true);
    try {
      const response = await fetch("/api/auth/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json();

      if (!response.ok) {
        showToast("Password not updated", data.error || "Please try again.", "error");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password updated", "Your account password has been changed.", "success");
    } catch {
      showToast("Connection error", "Could not reach the authentication service.", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCreateAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsCreatingAdmin(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newAdminName,
          email: newAdminEmail,
          phone: newAdminPhone,
          password: newAdminPassword,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        showToast("Account not created", data.error || "Please check the account details.", "error");
        return;
      }

      setNewAdminName("");
      setNewAdminEmail("");
      setNewAdminPhone("");
      setNewAdminPassword("");
      showToast("Administrator added", `${data.admin.name} can now sign in.`, "success");
    } catch {
      showToast("Connection error", "Could not reach the account service.", "error");
    } finally {
      setIsCreatingAdmin(false);
    }
  };

  const initials =
    adminName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "AD";
  const apiHealthy = health?.status === "healthy" && health.database === "connected";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Workspace</p>
        <h2 className="mt-1 font-headline text-2xl font-extrabold tracking-tight text-charcoal-accent">
          Account &amp; system settings
        </h2>
        <p className="mt-1 text-sm text-outline">
          Manage administrator access and check the API and database connection.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col gap-5">
          <section className="rounded-2xl border border-border-clean bg-surface-card p-6 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-charcoal-accent text-lg font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <h3 className="truncate font-headline text-lg font-bold text-charcoal-accent">
                  {adminName}
                </h3>
                <p className="truncate text-sm text-outline">{adminEmail}</p>
                <span className="mt-1 inline-flex rounded-full bg-gold-subtle px-2.5 py-1 text-[11px] font-bold text-secondary">
                  {adminRole.toUpperCase()}
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border-clean bg-surface-card p-6 shadow-sm">
            <div className="mb-5">
              <h3 className="font-headline text-base font-bold text-charcoal-accent">
                Change password
              </h3>
              <p className="mt-1 text-sm text-outline">
                Confirm your current password before choosing a new one.
              </p>
            </div>

            <form onSubmit={handlePasswordChange} className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-sm font-medium text-on-surface">Current password</span>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  className="w-full rounded-xl border border-border-clean bg-surface-subtle px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-secondary focus:ring-4 focus:ring-amber-500/10"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-on-surface">New password</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="w-full rounded-xl border border-border-clean bg-surface-subtle px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-secondary focus:ring-4 focus:ring-amber-500/10"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-on-surface">Confirm new password</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="w-full rounded-xl border border-border-clean bg-surface-subtle px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-secondary focus:ring-4 focus:ring-amber-500/10"
                />
              </label>
              <div className="sm:col-span-2 sm:flex sm:justify-end">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="w-full rounded-xl bg-charcoal-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {isUpdating ? "Updating..." : "Update password"}
                </button>
              </div>
            </form>
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section className="rounded-2xl border border-border-clean bg-surface-card p-6 shadow-sm">
            <div className="mb-5 flex items-start gap-3">
              <div className="rounded-xl bg-gold-subtle p-2.5 text-secondary">
                <UserRoundPlus size={19} aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-headline text-base font-bold text-charcoal-accent">
                  Add an administrator
                </h3>
                <p className="mt-1 text-sm text-outline">
                  Only a signed-in administrator can create another account.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateAdmin} className="space-y-3">
              <input
                type="text"
                required
                autoComplete="name"
                value={newAdminName}
                onChange={(event) => setNewAdminName(event.target.value)}
                placeholder="Full name"
                aria-label="New administrator name"
                className="w-full rounded-xl border border-border-clean bg-surface-subtle px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-secondary focus:ring-4 focus:ring-amber-500/10"
              />
              <input
                type="email"
                required
                autoComplete="email"
                value={newAdminEmail}
                onChange={(event) => setNewAdminEmail(event.target.value)}
                placeholder="Email address"
                aria-label="New administrator email"
                className="w-full rounded-xl border border-border-clean bg-surface-subtle px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-secondary focus:ring-4 focus:ring-amber-500/10"
              />
              <input
                type="tel"
                autoComplete="tel"
                value={newAdminPhone}
                onChange={(event) => setNewAdminPhone(event.target.value)}
                placeholder="Phone (optional)"
                aria-label="New administrator phone"
                className="w-full rounded-xl border border-border-clean bg-surface-subtle px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-secondary focus:ring-4 focus:ring-amber-500/10"
              />
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newAdminPassword}
                onChange={(event) => setNewAdminPassword(event.target.value)}
                placeholder="Temporary password (8+ characters)"
                aria-label="New administrator password"
                className="w-full rounded-xl border border-border-clean bg-surface-subtle px-3.5 py-2.5 text-sm text-on-surface outline-none transition focus:border-secondary focus:ring-4 focus:ring-amber-500/10"
              />
              <button
                type="submit"
                disabled={isCreatingAdmin}
                className="w-full rounded-xl border border-border-strong bg-white px-4 py-2.5 text-sm font-semibold text-charcoal-accent transition hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isCreatingAdmin ? "Creating account..." : "Create administrator"}
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-border-clean bg-surface-card p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-xl bg-surface-subtle p-2.5 text-charcoal-accent">
                <Activity size={19} aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-headline text-base font-bold text-charcoal-accent">
                  API &amp; database health
                </h3>
                <p className="text-xs text-outline">Live check from the backend service</p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-surface-subtle px-4 py-3">
              <span className="flex items-center gap-2 text-sm font-medium text-on-surface">
                <Database size={16} aria-hidden="true" />
                Database
              </span>
              <span className={`text-xs font-bold ${apiHealthy ? "text-status-verified" : "text-status-alert"}`}>
                {health ? health.database : healthError || "Checking..."}
              </span>
            </div>

            {health && (
              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-outline">Environment</dt>
                  <dd className="mt-1 font-semibold capitalize text-charcoal-accent">
                    {health.environment || "unknown"}
                  </dd>
                </div>
                <div>
                  <dt className="text-outline">Database latency</dt>
                  <dd className="mt-1 font-semibold text-charcoal-accent">
                    {health.latencyMs === undefined ? "—" : `${health.latencyMs} ms`}
                  </dd>
                </div>
                <div>
                  <dt className="text-outline">Service version</dt>
                  <dd className="mt-1 font-semibold text-charcoal-accent">{health.version || "—"}</dd>
                </div>
                <div>
                  <dt className="text-outline">Service status</dt>
                  <dd className={`mt-1 font-semibold ${apiHealthy ? "text-status-verified" : "text-status-alert"}`}>
                    {health.status}
                  </dd>
                </div>
              </dl>
            )}
          </section>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
            Public website forms can send inquiries and booking requests to this API. A payment gateway or live website publishing connection still needs to be configured separately.
          </div>
        </div>
      </div>
    </div>
  );
}
