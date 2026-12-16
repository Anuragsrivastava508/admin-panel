"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CarFront,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MapPinned,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;

    fetch("/api/auth/setup")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not check account setup status");
        return response.json();
      })
      .then((data) => {
        if (active) setRegistrationOpen(Boolean(data.registrationOpen));
      })
      .catch(() => {
        if (active) setRegistrationOpen(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg("");
    setIsLoading(true);

    const endpoint = isRegisterMode ? "/api/auth/register" : "/api/auth/login";
    const payload = isRegisterMode
      ? { name, email, password, phone }
      : { email, password };

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        const message =
          data.error || (isRegisterMode ? "Could not create the administrator account." : "Invalid credentials.");
        setErrorMsg(message);
        showToast("Sign-in failed", message, "error");
        return;
      }

      showToast(
        isRegisterMode ? "Account created" : "Welcome back",
        "You are signed in to the Budhram operations portal.",
        "success"
      );
      router.push("/");
      router.refresh();
    } catch {
      const message = "Could not connect to the authentication service. Try again.";
      setErrorMsg(message);
      showToast("Connection error", message, "error");
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = (register: boolean) => {
    setIsRegisterMode(register);
    setErrorMsg("");
  };

  return (
    <main className="min-h-screen bg-slate-100 p-4 sm:p-8 lg:flex lg:items-center lg:justify-center">
      <div className="mx-auto grid min-h-[min(760px,calc(100vh-4rem))] w-full max-w-6xl overflow-hidden rounded-[28px] border border-white bg-white shadow-2xl shadow-slate-900/10 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden bg-slate-950 px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-14">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_18%_8%,rgba(245,158,11,0.22),transparent_38%),linear-gradient(145deg,#17263b_0%,#0b1423_70%)]" />
          <div className="absolute -bottom-24 -left-20 h-80 w-[130%] rotate-[-8deg] rounded-[50%] border border-white/10 bg-white/[0.03]" />
          <div className="absolute -bottom-36 -left-12 h-80 w-[130%] rotate-[-8deg] rounded-[50%] border border-amber-300/15" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-lg shadow-amber-950/20">
              <CarFront aria-hidden="true" size={25} strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-sm font-bold tracking-[0.12em]">BUDHRAM</p>
              <p className="mt-0.5 text-[11px] font-medium tracking-[0.16em] text-slate-300">
                TOUR &amp; TRAVELS
              </p>
            </div>
          </div>

          <div className="relative z-10 max-w-xl py-12">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/20 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-amber-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Operations workspace
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.12] tracking-tight xl:text-5xl">
              Every journey,
              <span className="block text-amber-300">beautifully organized.</span>
            </h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">
              Manage guest enquiries, trip bookings, fleet operations and payment records from one secure place.
            </p>

            <div className="mt-9 grid max-w-md grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur">
                <MapPinned className="text-amber-300" size={19} aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold">Trip operations</p>
                <p className="mt-1 text-xs text-slate-400">Routes, guests and dispatch</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur">
                <ShieldCheck className="text-emerald-300" size={19} aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold">Secure access</p>
                <p className="mt-1 text-xs text-slate-400">Private admin workspace</p>
              </div>
            </div>
          </div>

          <p className="relative z-10 text-xs text-slate-400">
            © {new Date().getFullYear()} Budhram Tour &amp; Travels
          </p>
        </section>

        <section className="flex items-center justify-center px-6 py-10 sm:px-10 lg:px-12">
          <div className="w-full max-w-md">
            <div className="mb-9 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-950 text-amber-300">
                <CarFront size={23} aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-extrabold tracking-[0.1em] text-slate-900">BUDHRAM</p>
                <p className="text-[10px] font-semibold tracking-[0.14em] text-slate-500">
                  TOUR &amp; TRAVELS
                </p>
              </div>
            </div>

            <div className="mb-7">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
                Admin workspace
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                {isRegisterMode ? "Create your account" : "Welcome back"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {isRegisterMode
                  ? "Set up the first administrator account to get started."
                  : "Sign in to manage bookings, enquiries and daily operations."}
              </p>
            </div>

            {registrationOpen && (
              <div className="mb-6 flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => switchMode(false)}
                  className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                    !isRegisterMode
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                    isRegisterMode
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegisterMode && (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-slate-700">Full name</span>
                    <span className="relative block">
                      <UserRound
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        size={18}
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Your name"
                        className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                      />
                    </span>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                      Phone <span className="font-normal text-slate-400">· optional</span>
                    </span>
                    <input
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="+91 00000 00000"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                    />
                  </label>
                </>
              )}

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">Email address</span>
                <span className="relative block">
                  <Mail
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                </span>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">Password</span>
                <span className="relative block">
                  <KeyRound
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                    aria-hidden="true"
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={isRegisterMode ? 8 : undefined}
                    autoComplete={isRegisterMode ? "new-password" : "current-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={isRegisterMode ? "At least 8 characters" : "Enter your password"}
                    className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>

              <button
                type="submit"
                disabled={isLoading || (isRegisterMode && !registrationOpen)}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-900/15 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    {isRegisterMode ? "Creating account..." : "Signing in..."}
                  </>
                ) : (
                  <>
                    {isRegisterMode ? "Create administrator account" : "Sign in securely"}
                    {isRegisterMode ? (
                      <CheckCircle2 size={17} aria-hidden="true" />
                    ) : (
                      <ArrowRight size={17} aria-hidden="true" />
                    )}
                  </>
                )}
              </button>
            </form>

            {!registrationOpen && (
              <p className="mt-5 text-center text-xs leading-5 text-slate-500">
                New administrator accounts can only be created by a signed-in administrator.
              </p>
            )}

            <p className="mt-8 text-center text-xs text-slate-400">
              Protected access · Budhram Tour &amp; Travels
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
