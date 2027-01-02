"use client";

import React from "react";
import {
  LayoutDashboard,
  BookOpen,
  ClipboardCheck,
  QrCode,
  BarChart3,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const facultyNav: NavItem[] = [
  { label: "Dashboard", href: "/faculty", icon: LayoutDashboard },
  { label: "My Subjects", href: "/faculty/subjects", icon: BookOpen },
  { label: "Mark Attendance", href: "/faculty/attendance", icon: ClipboardCheck },
  { label: "QR Attendance", href: "/faculty/qr", icon: QrCode },
  { label: "Reports", href: "/faculty/reports", icon: BarChart3 },
];

export default function FacultyLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell allowedRole="faculty" title="Faculty Portal" navItems={facultyNav}>
      {children}
    </AppShell>
  );
}
