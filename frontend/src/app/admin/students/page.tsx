"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Search, GraduationCap } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { ClassRoom, Department, Student } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

export default function StudentsPage() {
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    phone: "",
    roll_number: "",
    semester: 1,
    department_id: "",
    class_id: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      const [st, depts, cls] = await Promise.all([
        apiRequest<Student[]>(`/api/admin/students${qs}`),
        apiRequest<Department[]>("/api/admin/departments"),
        apiRequest<ClassRoom[]>("/api/admin/classes"),
      ]);
      setStudents(st);
      setDepartments(depts);
      setClasses(cls);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load students", "error");
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      full_name: "",
      email: "",
      password: "",
      phone: "",
      roll_number: "",
      semester: 1,
      department_id: departments[0]?.id ? String(departments[0].id) : "",
      class_id: classes[0]?.id ? String(classes[0].id) : "",
    });
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      full_name: s.full_name,
      email: s.email,
      password: "",
      phone: s.phone || "",
      roll_number: s.roll_number,
      semester: s.semester,
      department_id: s.department_id ? String(s.department_id) : "",
      class_id: s.class_id ? String(s.class_id) : "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload: Record<string, unknown> = {
          full_name: form.full_name,
          email: form.email,
          phone: form.phone || null,
          roll_number: form.roll_number,
          semester: Number(form.semester),
          department_id: form.department_id ? Number(form.department_id) : 0,
          class_id: form.class_id ? Number(form.class_id) : 0,
        };
        if (form.password) payload.password = form.password;
        await apiRequest(`/api/admin/students/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast("Student updated");
      } else {
        await apiRequest("/api/admin/students", {
          method: "POST",
          body: JSON.stringify({
            ...form,
            semester: Number(form.semester),
            department_id: form.department_id ? Number(form.department_id) : null,
            class_id: form.class_id ? Number(form.class_id) : null,
          }),
        });
        toast("Student account created");
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: Student) => {
    if (!confirm(`Delete student "${s.full_name}" (${s.roll_number})?`)) return;
    try {
      await apiRequest(`/api/admin/students/${s.id}`, { method: "DELETE" });
      toast("Student deleted");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Student Directory"
          description="Manage student profiles, class enrollments, and view overall attendance percentages."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search students..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add Student
              </Button>
            </div>
          }
        />
        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </div>
        ) : students.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={GraduationCap}
              title="No students found"
              description="Add students and enroll them into classes to track their attendance."
              action={<Button onClick={openCreate}>Add Student</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Roll No</th>
                  <th className="px-6 py-3">Name & Email</th>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-6 py-3">Class</th>
                  <th className="px-4 py-3 text-center">Sem</th>
                  <th className="px-4 py-3 text-center">Attendance %</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                      {s.roll_number}
                    </td>
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-slate-900">{s.full_name}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{s.department_name || "—"}</td>
                    <td className="px-6 py-3.5 text-slate-600">{s.class_name || "—"}</td>
                    <td className="px-4 py-3.5 text-center">{s.semester}</td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.attendance_percentage >= 75
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {s.attendance_percentage}%
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(s)}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Student" : "Add Student"}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              required
            />
            <Input
              label="Roll Number"
              placeholder="CSE2406"
              value={form.roll_number}
              onChange={(e) => setForm({ ...form, roll_number: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Email Address"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <Input
              label={editing ? "New Password (leave blank to keep)" : "Initial Password"}
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!editing}
              minLength={6}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Semester"
              type="number"
              min={1}
              max={12}
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
              required
            />
            <Select
              label="Department"
              value={form.department_id}
              onChange={(e) => setForm({ ...form, department_id: e.target.value })}
            >
              <option value="">None</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code}
                </option>
              ))}
            </Select>
            <Select
              label="Class"
              value={form.class_id}
              onChange={(e) => setForm({ ...form, class_id: e.target.value })}
            >
              <option value="">None</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} - {c.section}
                </option>
              ))}
            </Select>
          </div>
          <Input
            label="Phone (optional)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Student"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
