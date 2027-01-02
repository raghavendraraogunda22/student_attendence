"use client";

import React, { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { AttendanceRecord } from "@/lib/types";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";

export default function StudentAttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = statusFilter ? `?status=${statusFilter}` : "";
    apiRequest<AttendanceRecord[]>(`/api/student/history${qs}`)
      .then(setRecords)
      .finally(() => setLoading(false));
  }, [statusFilter]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Attendance History"
          description="Complete chronological log of your marked classes."
          action={
            <div className="w-40">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
              </Select>
            </div>
          }
        />
        {loading ? (
          <CardBody className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </CardBody>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Subject</th>
                  <th className="px-6 py-3">Faculty</th>
                  <th className="px-6 py-3">Method</th>
                  <th className="px-6 py-3">Remarks</th>
                  <th className="px-6 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.length ? (
                  records.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-3.5 text-slate-600">{r.date}</td>
                      <td className="px-6 py-3.5">
                        <span className="font-mono text-xs font-semibold text-indigo-600">
                          {r.subject_code}
                        </span>{" "}
                        <span className="font-medium text-slate-900">{r.subject_name}</span>
                      </td>
                      <td className="px-6 py-3.5 text-slate-500">
                        {r.marked_by_name || "—"}
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge variant={r.source}>{r.source.toUpperCase()}</Badge>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">
                        {r.remarks || "—"}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Badge variant={r.status}>{r.status}</Badge>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                      No attendance records match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
