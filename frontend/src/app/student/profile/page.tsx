"use client";

import React, { useEffect, useState } from "react";
import { User, Lock } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

interface StudentProfileData {
  full_name: string;
  email: string;
  phone?: string | null;
  roll_number: string;
  semester: number;
  department_name?: string | null;
  class_name?: string | null;
}

export default function StudentProfilePage() {
  const { toast } = useToast();
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<StudentProfileData>("/api/student/profile").then(setProfile);
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast("New passwords do not match", "error");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      toast("Password changed successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to change password", "error");
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader
          title="My Profile"
          description="Your institutional enrollment details."
        />
        <CardBody>
          <div className="mb-6 flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              <User className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{profile.full_name}</h3>
              <p className="text-sm text-slate-500">{profile.email}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              { label: "Roll Number", value: profile.roll_number },
              { label: "Department", value: profile.department_name || "—" },
              { label: "Class / Section", value: profile.class_name || "—" },
              { label: "Semester", value: `Semester ${profile.semester}` },
              { label: "Phone", value: profile.phone || "Not provided" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {item.label}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Security & Password"
          description="Update your login password regularly."
        />
        <CardBody>
          <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New Password"
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Input
              label="Confirm New Password"
              type="password"
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" loading={saving}>
              <Lock className="h-4 w-4" />
              Update Password
            </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
