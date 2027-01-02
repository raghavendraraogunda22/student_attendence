"use client";

import React, { useEffect, useState } from "react";
import { Save, CheckCircle2, Clock, XCircle, ClipboardCheck } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type {
  AttendanceRecord,
  AttendanceStatus,
  FacultyAssignedSubject,
} from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

interface StudentRow {
  id: number;
  full_name: string;
  roll_number: string;
  class_id?: number | null;
  class_name?: string | null;
}

export default function MarkAttendancePage() {
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<FacultyAssignedSubject[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [statuses, setStatuses] = useState<Record<number, AttendanceStatus>>({});
  const [allowUpdate, setAllowUpdate] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<FacultyAssignedSubject[]>("/api/faculty/subjects")
      .then((data) => {
        setSubjects(data);
        if (data.length > 0) setSubjectId(String(data[0].subject_id));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!subjectId) return;
    setLoading(true);
    Promise.all([
      apiRequest<StudentRow[]>(`/api/faculty/students?subject_id=${subjectId}`),
      apiRequest<AttendanceRecord[]>(
        `/api/attendance/records?subject_id=${subjectId}&attendance_date=${attendanceDate}`
      ),
    ])
      .then(([stList, existingRecords]) => {
        setStudents(stList);
        const existingMap: Record<number, AttendanceStatus> = {};
        existingRecords.forEach((r) => {
          existingMap[r.student_id] = r.status;
        });
        const initial: Record<number, AttendanceStatus> = {};
        stList.forEach((s) => {
          initial[s.id] = existingMap[s.id] || "present";
        });
        setStatuses(initial);
      })
      .catch((err) => toast(err instanceof Error ? err.message : "Failed to load roster", "error"))
      .finally(() => setLoading(false));
  }, [subjectId, attendanceDate, toast]);

  const setAll = (status: AttendanceStatus) => {
    const next: Record<number, AttendanceStatus> = {};
    students.forEach((s) => (next[s.id] = status));
    setStatuses(next);
  };

  const handleSave = async () => {
    if (!subjectId || !students.length) return;
    const selectedSubj = subjects.find((s) => String(s.subject_id) === subjectId);
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>("/api/attendance/mark", {
        method: "POST",
        body: JSON.stringify({
          subject_id: Number(subjectId),
          class_id: selectedSubj?.class_id || null,
          attendance_date: attendanceDate,
          allow_update: allowUpdate,
          entries: students.map((s) => ({
            student_id: s.id,
            status: statuses[s.id] || "present",
          })),
        }),
      });
      toast(res.message);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to save attendance", "error");
    } finally {
      setSaving(false);
    }
  };

  const presentCount = Object.values(statuses).filter((s) => s === "present").length;
  const lateCount = Object.values(statuses).filter((s) => s === "late").length;
  const absentCount = Object.values(statuses).filter((s) => s === "absent").length;

  return (
    <div className="space-y-6">
      <Card>
        <CardBody className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-72">
              <Select
                label="Select Subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s.assignment_id} value={s.subject_id}>
                    {s.subject_code} — {s.subject_name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-44">
              <Input
                label="Date"
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
              />
            </div>
            <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={allowUpdate}
                onChange={(e) => setAllowUpdate(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Update existing records
            </label>
          </div>
          <Button onClick={handleSave} loading={saving} disabled={students.length === 0}>
            <Save className="h-4 w-4" />
            Save Attendance
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Student Roster"
          description={`Present: ${presentCount} • Late: ${lateCount} • Absent: ${absentCount}`}
          action={
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={() => setAll("present")}>
                All Present
              </Button>
              <Button variant="outline" size="sm" onClick={() => setAll("absent")}>
                All Absent
              </Button>
            </div>
          }
        />
        {loading ? (
          <CardBody className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </CardBody>
        ) : students.length === 0 ? (
          <CardBody>
            <EmptyState
              icon={ClipboardCheck}
              title="No students to mark"
              description="Assign students to this subject's class to record manual attendance."
            />
          </CardBody>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Roll No</th>
                  <th className="px-6 py-3">Student Name</th>
                  <th className="px-6 py-3">Class</th>
                  <th className="px-6 py-3 text-right">Mark Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((st) => {
                  const cur = statuses[st.id] || "present";
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                        {st.roll_number}
                      </td>
                      <td className="px-6 py-3.5 font-medium text-slate-900">
                        {st.full_name}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500">{st.class_name || "—"}</td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                          <button
                            type="button"
                            onClick={() =>
                              setStatuses((prev) => ({ ...prev, [st.id]: "present" }))
                            }
                            className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              cur === "present"
                                ? "bg-emerald-600 text-white shadow-sm"
                                : "text-slate-600 hover:bg-white"
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Present
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStatuses((prev) => ({ ...prev, [st.id]: "late" }))
                            }
                            className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              cur === "late"
                                ? "bg-amber-500 text-white shadow-sm"
                                : "text-slate-600 hover:bg-white"
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" />
                            Late
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStatuses((prev) => ({ ...prev, [st.id]: "absent" }))
                            }
                            className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              cur === "absent"
                                ? "bg-rose-600 text-white shadow-sm"
                                : "text-slate-600 hover:bg-white"
                            }`}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Absent
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
