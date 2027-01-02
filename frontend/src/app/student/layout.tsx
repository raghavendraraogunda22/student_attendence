"use client";

import React from "react";
import {
  LayoutDashboard,
  ClipboardList,
  QrCode,
  User,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const studentNav: NavItem[] = [
  { label: "Dashboard", href: "/student", icon: LayoutDashboard },
  { label: "My Attendance", href: "/student/attendance", icon: ClipboardList },
  { label: "Scan QR Code", href: "/student/scan", icon: QrCode },
  { label: "Profile", href: "/student/profile", icon: User },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell allowedRole="student" title="Student Portal" navItems={studentNav}>
      {children}
    </AppShell>
  );
}
