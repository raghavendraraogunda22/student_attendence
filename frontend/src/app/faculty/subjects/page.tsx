"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Users } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { FacultyAssignedSubject } from "@/lib/types";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

interface FacultyStudent {
  id: number;
  full_name: string;
  email: string;
  roll_number: string;
  semester: number;
  department_name?: string | null;
  class_name?: string | null;
  attendance_percentage: number;
}

export default function FacultySubjectsPage() {
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<FacultyAssignedSubject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<FacultyAssignedSubject | null>(null);
  const [students, setStudents] = useState<FacultyStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);

  useEffect(() => {
    apiRequest<FacultyAssignedSubject[]>("/api/faculty/subjects")
      .then((data) => {
        setSubjects(data);
        if (data.length > 0) setSelectedSubject(data[0]);
      })
      .catch((err) => toast(err instanceof Error ? err.message : "Failed to load subjects", "error"))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    if (!selectedSubject) return;
    setLoadingStudents(true);
    apiRequest<FacultyStudent[]>(`/api/faculty/students?subject_id=${selectedSubject.subject_id}`)
      .then(setStudents)
      .catch((err) => toast(err instanceof Error ? err.message : "Failed to load students", "error"))
      .finally(() => setLoadingStudents(false));
  }, [selectedSubject, toast]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  if (!subjects.length) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No subjects assigned"
        description="Ask your administrator to assign subjects to your faculty profile."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subjects.map((subj) => {
          const active = selectedSubject?.assignment_id === subj.assignment_id;
          return (
            <button
              key={subj.assignment_id}
              type="button"
              onClick={() => setSelectedSubject(subj)}
              className={`rounded-2xl border p-5 text-left transition-all cursor-pointer ${
                active
                  ? "border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500"
                  : "border-slate-200 bg-white hover:border-indigo-200 hover:shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                  {subj.subject_code}
                </span>
                <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  <Users className="h-3.5 w-3.5" />
                  {subj.student_count} students
                </span>
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900">
                {subj.subject_name}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {subj.class_name || "No class"} • Sem {subj.semester} • {subj.credits} Credits
              </p>
            </button>
          );
        })}
      </div>

      {selectedSubject && (
        <Card>
          <CardHeader
            title={`Enrolled Students — ${selectedSubject.subject_code}`}
            description={`${selectedSubject.subject_name} (${selectedSubject.class_name || "All"})`}
          />
          {loadingStudents ? (
            <CardBody className="flex justify-center py-12">
              <div className="h-7 w-7 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
            </CardBody>
          ) : students.length === 0 ? (
            <CardBody>
              <EmptyState
                icon={Users}
                title="No students enrolled"
                description="There are currently no students assigned to this class."
              />
            </CardBody>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Roll No</th>
                    <th className="px-6 py-3">Student Name</th>
                    <th className="px-6 py-3">Email</th>
                    <th className="px-6 py-3">Class</th>
                    <th className="px-6 py-3 text-right">Overall %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                        {st.roll_number}
                      </td>
                      <td className="px-6 py-3.5 font-medium text-slate-900">
                        {st.full_name}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500">{st.email}</td>
                      <td className="px-6 py-3.5 text-slate-600">{st.class_name || "—"}</td>
                      <td className="px-6 py-3.5 text-right">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            st.attendance_percentage >= 75
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {st.attendance_percentage}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
