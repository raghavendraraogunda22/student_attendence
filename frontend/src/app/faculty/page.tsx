"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  ClipboardCheck,
  QrCode,
  TrendingUp,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { AttendanceRecord, DailyTrendPoint } from "@/lib/types";
import { StatCard } from "@/components/ui/StatCard";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  AttendanceTrendChart,
  CategoryBarChart,
} from "@/components/charts/AttendanceCharts";

interface FacultyDashboardData {
  counts: {
    assigned_subjects: number;
    students: number;
    today_marked: number;
    active_qr_sessions: number;
  };
  attendance: {
    total_records: number;
    present: number;
    late: number;
    absent: number;
    overall_percentage: number;
  };
  subject_breakdown: {
    subject_id: number;
    subject_name: string;
    subject_code: string;
    class_id: number | null;
    class_name: string | null;
    total_records: number;
    attendance_percentage: number;
  }[];
  trend: DailyTrendPoint[];
  recent_attendance: AttendanceRecord[];
}

export default function FacultyDashboardPage() {
  const [data, setData] = useState<FacultyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<FacultyDashboardData>("/api/faculty/dashboard")
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Welcome back
          </h2>
          <p className="text-sm text-slate-500">
            Here is the attendance overview for your assigned subjects.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/faculty/attendance">
            <Button variant="outline">
              <ClipboardCheck className="h-4 w-4" />
              Mark Manual
            </Button>
          </Link>
          <Link href="/faculty/qr">
            <Button>
              <QrCode className="h-4 w-4" />
              Generate QR
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Assigned Subjects"
          value={data.counts.assigned_subjects}
          icon={BookOpen}
          tone="indigo"
        />
        <StatCard
          label="Total Students"
          value={data.counts.students}
          icon={GraduationCap}
          tone="sky"
        />
        <StatCard
          label="Marked Today"
          value={data.counts.today_marked}
          subtitle={`${data.counts.active_qr_sessions} active QR session(s)`}
          icon={ClipboardCheck}
          tone="amber"
        />
        <StatCard
          label="Overall Rate"
          value={`${data.attendance.overall_percentage}%`}
          subtitle={`${data.attendance.total_records} total records`}
          icon={TrendingUp}
          tone={data.attendance.overall_percentage >= 75 ? "emerald" : "rose"}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Attendance Trend" description="Last 14 days across your subjects" />
          <CardBody>
            <AttendanceTrendChart data={data.trend} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="By Subject" description="Average attendance %" />
          <CardBody>
            <CategoryBarChart
              data={data.subject_breakdown as unknown as Record<string, unknown>[]}
              nameKey="subject_code"
              valueKey="attendance_percentage"
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Recent Attendance Entries" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Student</th>
                <th className="px-6 py-3">Subject</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Source</th>
                <th className="px-6 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recent_attendance.length ? (
                data.recent_attendance.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3">
                      <p className="font-medium text-slate-900">{rec.student_name}</p>
                      <p className="font-mono text-xs text-slate-400">{rec.roll_number}</p>
                    </td>
                    <td className="px-6 py-3 text-slate-600">{rec.subject_code}</td>
                    <td className="px-6 py-3 text-xs text-slate-500">{rec.date}</td>
                    <td className="px-6 py-3">
                      <Badge variant={rec.source}>{rec.source.toUpperCase()}</Badge>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <Badge variant={rec.status}>{rec.status}</Badge>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    No attendance recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
