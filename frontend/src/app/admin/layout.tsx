"use client";

import React from "react";
import {
  LayoutDashboard,
  Building2,
  School,
  BookOpen,
  UserCheck,
  GraduationCap,
  BarChart3,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";

const adminNav: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Departments", href: "/admin/departments", icon: Building2 },
  { label: "Classes", href: "/admin/classes", icon: School },
  { label: "Subjects & Assign", href: "/admin/subjects", icon: BookOpen },
  { label: "Faculty", href: "/admin/faculty", icon: UserCheck },
  { label: "Students", href: "/admin/students", icon: GraduationCap },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell allowedRole="admin" title="Admin Console" navItems={adminNav}>
      {children}
    </AppShell>
  );
}
