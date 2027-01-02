"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckSquare, ShieldCheck, QrCode, BarChart3, AlertCircle } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace(`/${user.role}`);
    }
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      router.replace(`/${loggedIn.role}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      {/* Left branding panel */}
      <div className="relative hidden flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg">
            <CheckSquare className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight">Attendify</span>
            <p className="text-xs text-slate-400">Smart Student Attendance</p>
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Fast, accurate attendance for modern campuses.
          </h2>
          <p className="max-w-md text-base text-slate-300">
            Manage departments, track classes, generate time-limited QR check-ins, and export comprehensive PDF and Excel reports from one clean workspace.
          </p>
          <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-4">
              <QrCode className="mb-2 h-5 w-5 text-indigo-400" />
              <p className="text-sm font-semibold">QR Check-in</p>
              <p className="mt-1 text-xs text-slate-400">Anti-duplicate, expiring session codes</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-4">
              <ShieldCheck className="mb-2 h-5 w-5 text-emerald-400" />
              <p className="text-sm font-semibold">Role Security</p>
              <p className="mt-1 text-xs text-slate-400">JWT auth for Admin, Faculty & Student</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-4">
              <BarChart3 className="mb-2 h-5 w-5 text-sky-400" />
              <p className="text-sm font-semibold">Live Reports</p>
              <p className="mt-1 text-xs text-slate-400">One-click PDF & Excel exports</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} Attendify — Smart Student Attendance Management System
        </p>
      </div>

      {/* Right login form */}
      <div className="flex items-center justify-center bg-slate-50 p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <CheckSquare className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              Attendify
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Sign in to your account
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Enter your institutional email and password to continue.
              </p>
            </div>

            {error && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                placeholder="you@attendify.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label="Password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Button
                type="submit"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                Sign In
              </Button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Seeded Demo Accounts
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@attendify.edu");
                    setPassword("Admin@123");
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("priya.sharma@attendify.edu");
                    setPassword("Faculty@123");
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                >
                  Faculty
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("aarav.patel@attendify.edu");
                    setPassword("Student@123");
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                >
                  Student
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
