"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  CheckCircle2,
  Clock,
  XCircle,
  QrCode,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { AttendanceRecord, DailyTrendPoint } from "@/lib/types";
import { StatCard } from "@/components/ui/StatCard";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  AttendanceTrendChart,
  StatusDonutChart,
} from "@/components/charts/AttendanceCharts";

interface StudentDashboardData {
  profile: {
    id: number;
    full_name: string;
    email: string;
    roll_number: string;
    semester: number;
    department_name?: string | null;
    class_name?: string | null;
  };
  overall: {
    total_classes: number;
    present: number;
    late: number;
    absent: number;
    percentage: number;
  };
  subjects: {
    subject_id: number;
    subject_name: string;
    subject_code: string;
    faculty_name?: string | null;
    total_classes: number;
    present: number;
    late: number;
    absent: number;
    percentage: number;
  }[];
  trend: DailyTrendPoint[];
  recent_history: AttendanceRecord[];
}

export default function StudentDashboardPage() {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<StudentDashboardData>("/api/student/dashboard")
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
            Hi, {data.profile.full_name}
          </h2>
          <p className="text-sm text-slate-500">
            {data.profile.roll_number} • {data.profile.class_name || "No class assigned"} • Sem{" "}
            {data.profile.semester}
          </p>
        </div>
        <Link href="/student/scan">
          <Button>
            <QrCode className="h-4 w-4" />
            Scan QR to Mark Present
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Overall Attendance"
          value={`${data.overall.percentage}%`}
          subtitle={`${data.overall.total_classes} total classes`}
          icon={TrendingUp}
          tone={data.overall.percentage >= 75 ? "emerald" : "rose"}
        />
        <StatCard label="Present" value={data.overall.present} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Late" value={data.overall.late} icon={Clock} tone="amber" />
        <StatCard label="Absent" value={data.overall.absent} icon={XCircle} tone="rose" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="My Attendance Trend" description="Past 14 days" />
          <CardBody>
            <AttendanceTrendChart data={data.trend} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Summary Split" />
          <CardBody>
            <StatusDonutChart
              present={data.overall.present}
              late={data.overall.late}
              absent={data.overall.absent}
            />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Subject-wise Attendance"
          action={
            <Link href="/student/attendance" className="text-xs font-semibold text-indigo-600 hover:underline">
              View Full History
            </Link>
          }
        />
        <CardBody className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.subjects.length ? (
            data.subjects.map((s) => (
              <div
                key={s.subject_id}
                className="rounded-xl border border-slate-200 p-4 transition-shadow hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-indigo-600">
                      {s.subject_code}
                    </span>
                    <h4 className="font-semibold text-slate-900">{s.subject_name}</h4>
                    <p className="text-xs text-slate-500">
                      {s.faculty_name || "Faculty unassigned"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      s.percentage >= 75
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {s.percentage}%
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      s.percentage >= 75 ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                    style={{ width: `${Math.min(100, s.percentage)}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>{s.total_classes} classes</span>
                  <span>
                    P: {s.present} • L: {s.late} • A: {s.absent}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <p className="col-span-2 py-6 text-center text-sm text-slate-400">
              No subjects found for your class yet.
            </p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Recent History" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Subject</th>
                <th className="px-6 py-3">Method</th>
                <th className="px-6 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recent_history.length ? (
                data.recent_history.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3 text-slate-600">{rec.date}</td>
                    <td className="px-6 py-3 font-medium text-slate-900">
                      {rec.subject_code} — {rec.subject_name}
                    </td>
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
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-400">
                    No attendance records yet.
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
