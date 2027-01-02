"use client";

import React, { useEffect, useState } from "react";
import {
  GraduationCap,
  UserCheck,
  Building2,
  BookOpen,
  TrendingUp,
  School,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { AttendanceRecord, DailyTrendPoint } from "@/lib/types";
import { StatCard } from "@/components/ui/StatCard";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  AttendanceTrendChart,
  CategoryBarChart,
  StatusDonutChart,
} from "@/components/charts/AttendanceCharts";

interface AdminDashboardData {
  counts: {
    students: number;
    faculty: number;
    departments: number;
    classes: number;
    subjects: number;
  };
  attendance: {
    total_records: number;
    present: number;
    late: number;
    absent: number;
    overall_percentage: number;
    today_total: number;
    today_present: number;
    today_late: number;
    today_absent: number;
  };
  trend: DailyTrendPoint[];
  department_stats: {
    id: number;
    name: string;
    code: string;
    students: number;
    faculty: number;
    subjects: number;
    attendance_percentage: number;
  }[];
  recent_attendance: AttendanceRecord[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<AdminDashboardData>("/api/admin/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error || "Unable to load dashboard data."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Students" value={data.counts.students} icon={GraduationCap} tone="indigo" />
        <StatCard label="Faculty" value={data.counts.faculty} icon={UserCheck} tone="sky" />
        <StatCard label="Departments" value={data.counts.departments} icon={Building2} tone="slate" />
        <StatCard label="Classes" value={data.counts.classes} icon={School} tone="amber" />
        <StatCard label="Subjects" value={data.counts.subjects} icon={BookOpen} tone="emerald" />
        <StatCard
          label="Overall Rate"
          value={`${data.attendance.overall_percentage}%`}
          subtitle={`${data.attendance.total_records} records`}
          icon={TrendingUp}
          tone={data.attendance.overall_percentage >= 75 ? "emerald" : "rose"}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Attendance Trend"
            description="Daily institutional attendance percentage (past 14 days)"
          />
          <CardBody>
            <AttendanceTrendChart data={data.trend} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Overall Distribution" description="Present, Late & Absent split" />
          <CardBody>
            <StatusDonutChart
              present={data.attendance.present}
              late={data.attendance.late}
              absent={data.attendance.absent}
            />
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader title="By Department" description="Attendance rate per department" />
          <CardBody>
            <CategoryBarChart
              data={data.department_stats as unknown as Record<string, unknown>[]}
              nameKey="code"
              valueKey="attendance_percentage"
            />
          </CardBody>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Recent Attendance Activity" description="Latest 10 marked entries" />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Subject</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Source</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recent_attendance.length ? (
                  data.recent_attendance.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{rec.student_name}</p>
                        <p className="font-mono text-xs text-slate-400">{rec.roll_number}</p>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{rec.subject_code}</td>
                      <td className="px-5 py-3 text-xs text-slate-500">{rec.date}</td>
                      <td className="px-5 py-3">
                        <Badge variant={rec.source}>{rec.source.toUpperCase()}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Badge variant={rec.status}>{rec.status}</Badge>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                      No attendance records yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
