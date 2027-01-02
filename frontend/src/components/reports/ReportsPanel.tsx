"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  CalendarRange,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
} from "lucide-react";
import { apiRequest, downloadFile } from "@/lib/api";
import type { ReportSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Select, Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import {
  AttendanceTrendChart,
  StatusDonutChart,
} from "@/components/charts/AttendanceCharts";

export function ReportsPanel() {
  const { toast } = useToast();
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly" | "custom">("monthly");
  const [groupBy, setGroupBy] = useState<"subject" | "student">("subject");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [report, setReport] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    params.set("period", period);
    params.set("group_by", groupBy);
    if (period === "custom" && startDate && endDate) {
      params.set("start_date", startDate);
      params.set("end_date", endDate);
    }
    return params.toString();
  }, [period, groupBy, startDate, endDate]);

  const fetchReport = useCallback(async () => {
    if (period === "custom" && (!startDate || !endDate)) return;
    setLoading(true);
    try {
      const data = await apiRequest<ReportSummary>(
        `/api/reports/summary?${buildQuery()}`
      );
      setReport(data);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load report", "error");
    } finally {
      setLoading(false);
    }
  }, [buildQuery, period, startDate, endDate, toast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExport = async (type: "pdf" | "excel") => {
    setExporting(type);
    try {
      const ext = type === "pdf" ? "pdf" : "xlsx";
      await downloadFile(
        `/api/reports/export/${type}?${buildQuery()}`,
        `attendify_${period}_${groupBy}_report.${ext}`
      );
      toast(`Report exported as ${type.toUpperCase()}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardBody className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-40">
              <Select
                label="Report Period"
                value={period}
                onChange={(e) =>
                  setPeriod(e.target.value as "daily" | "weekly" | "monthly" | "custom")
                }
              >
                <option value="daily">Daily (Today)</option>
                <option value="weekly">Weekly (7 days)</option>
                <option value="monthly">Monthly (30 days)</option>
                <option value="custom">Custom Range</option>
              </Select>
            </div>
            <div className="w-44">
              <Select
                label="Group By"
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value as "subject" | "student")}
              >
                <option value="subject">Subject-wise</option>
                <option value="student">Student-wise</option>
              </Select>
            </div>
            {period === "custom" && (
              <>
                <div className="w-40">
                  <Input
                    label="Start Date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="w-40">
                  <Input
                    label="End Date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => handleExport("pdf")}
              loading={exporting === "pdf"}
            >
              <FileText className="h-4 w-4 text-rose-600" />
              Export PDF
            </Button>
            <Button
              variant="outline"
              onClick={() => handleExport("excel")}
              loading={exporting === "excel"}
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Export Excel
            </Button>
          </div>
        </CardBody>
      </Card>

      {loading || !report ? (
        <div className="flex h-48 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Records"
              value={report.total_records}
              subtitle={`${report.start_date} to ${report.end_date}`}
              icon={CalendarRange}
              tone="indigo"
            />
            <StatCard
              label="Overall Attendance"
              value={`${report.overall_percentage}%`}
              subtitle="Present + Late"
              icon={TrendingUp}
              tone="sky"
            />
            <StatCard
              label="Present / Late"
              value={`${report.present_count} / ${report.late_count}`}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label="Absent"
              value={report.absent_count}
              icon={XCircle}
              tone="rose"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Attendance Percentage Trend"
                description={`${report.start_date} through ${report.end_date}`}
              />
              <CardBody>
                <AttendanceTrendChart data={report.trend} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Status Distribution" description="Breakdown of records" />
              <CardBody>
                <StatusDonutChart
                  present={report.present_count}
                  late={report.late_count}
                  absent={report.absent_count}
                />
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader
              title={groupBy === "subject" ? "Subject-wise Breakdown" : "Student-wise Breakdown"}
              description="Export this exact table to PDF or Excel using the buttons above."
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-3">
                      {groupBy === "subject" ? "Code" : "Roll No"}
                    </th>
                    <th className="px-6 py-3">
                      {groupBy === "subject" ? "Subject" : "Student"}
                    </th>
                    <th className="px-6 py-3">Department</th>
                    <th className="px-6 py-3">Class</th>
                    <th className="px-4 py-3 text-center">Total</th>
                    <th className="px-4 py-3 text-center text-emerald-700">Present</th>
                    <th className="px-4 py-3 text-center text-amber-700">Late</th>
                    <th className="px-4 py-3 text-center text-rose-700">Absent</th>
                    <th className="px-6 py-3 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {groupBy === "subject" ? (
                    report.subject_rows.length ? (
                      report.subject_rows.map((r) => (
                        <tr key={r.subject_id} className="hover:bg-slate-50/60">
                          <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                            {r.subject_code}
                          </td>
                          <td className="px-6 py-3.5 font-medium text-slate-900">
                            {r.subject_name}
                          </td>
                          <td className="px-6 py-3.5 text-slate-600">
                            {r.department_name || "—"}
                          </td>
                          <td className="px-6 py-3.5 text-slate-600">
                            {r.class_name || "—"}
                          </td>
                          <td className="px-4 py-3.5 text-center font-medium">{r.total_records}</td>
                          <td className="px-4 py-3.5 text-center text-emerald-700">{r.present}</td>
                          <td className="px-4 py-3.5 text-center text-amber-700">{r.late}</td>
                          <td className="px-4 py-3.5 text-center text-rose-700">{r.absent}</td>
                          <td className="px-6 py-3.5 text-right">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                r.percentage >= 75
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {r.percentage}%
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9} className="px-6 py-10 text-center text-slate-400">
                          No records found for this date range.
                        </td>
                      </tr>
                    )
                  ) : report.student_rows.length ? (
                    report.student_rows.map((r) => (
                      <tr key={r.student_id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                          {r.roll_number}
                        </td>
                        <td className="px-6 py-3.5 font-medium text-slate-900">
                          {r.student_name}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">
                          {r.department_name || "—"}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">
                          {r.class_name || "—"}
                        </td>
                        <td className="px-4 py-3.5 text-center font-medium">{r.total_records}</td>
                        <td className="px-4 py-3.5 text-center text-emerald-700">{r.present}</td>
                        <td className="px-4 py-3.5 text-center text-amber-700">{r.late}</td>
                        <td className="px-4 py-3.5 text-center text-rose-700">{r.absent}</td>
                        <td className="px-6 py-3.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              r.percentage >= 75
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {r.percentage}%
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={9} className="px-6 py-10 text-center text-slate-400">
                        No records found for this date range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
