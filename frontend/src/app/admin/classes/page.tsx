"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, School } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { ClassRoom, Department } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

export default function ClassesPage() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClassRoom | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    section: "A",
    semester: 1,
    academic_year: "2026-2027",
    department_id: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, depts] = await Promise.all([
        apiRequest<ClassRoom[]>("/api/admin/classes"),
        apiRequest<Department[]>("/api/admin/departments"),
      ]);
      setClasses(cls);
      setDepartments(depts);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load classes", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      section: "A",
      semester: 1,
      academic_year: "2026-2027",
      department_id: departments[0]?.id ? String(departments[0].id) : "",
    });
    setModalOpen(true);
  };

  const openEdit = (c: ClassRoom) => {
    setEditing(c);
    setForm({
      name: c.name,
      section: c.section,
      semester: c.semester,
      academic_year: c.academic_year,
      department_id: String(c.department_id),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      semester: Number(form.semester),
      department_id: Number(form.department_id),
    };
    try {
      if (editing) {
        await apiRequest(`/api/admin/classes/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast("Class updated");
      } else {
        await apiRequest("/api/admin/classes", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast("Class created");
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: ClassRoom) => {
    if (!confirm(`Delete class "${c.name} - ${c.section}"?`)) return;
    try {
      await apiRequest(`/api/admin/classes/${c.id}`, { method: "DELETE" });
      toast("Class deleted");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Classes & Sections"
          description="Organize students and subjects by academic class, section, and semester."
          action={
            <Button onClick={openCreate} disabled={departments.length === 0}>
              <Plus className="h-4 w-4" />
              Add Class
            </Button>
          }
        />
        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </div>
        ) : classes.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={School}
              title="No classes found"
              description="Create a class section linked to a department."
              action={<Button onClick={openCreate}>Add Class</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Class Name</th>
                  <th className="px-4 py-3 text-center">Section</th>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-4 py-3 text-center">Semester</th>
                  <th className="px-4 py-3 text-center">Year</th>
                  <th className="px-4 py-3 text-center">Students</th>
                  <th className="px-4 py-3 text-center">Subjects</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classes.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5 font-medium text-slate-900">{c.name}</td>
                    <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-indigo-600">
                      {c.section}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{c.department_name || "—"}</td>
                    <td className="px-4 py-3.5 text-center">Sem {c.semester}</td>
                    <td className="px-4 py-3.5 text-center text-xs text-slate-500">
                      {c.academic_year}
                    </td>
                    <td className="px-4 py-3.5 text-center">{c.student_count}</td>
                    <td className="px-4 py-3.5 text-center">{c.subject_count}</td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(c)}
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
        title={editing ? "Edit Class" : "Add Class"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Class Name"
            placeholder="e.g., B.Tech CSE Year 2"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Section"
              placeholder="A"
              value={form.section}
              onChange={(e) => setForm({ ...form, section: e.target.value })}
              required
            />
            <Input
              label="Semester"
              type="number"
              min={1}
              max={12}
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
              required
            />
          </div>
          <Input
            label="Academic Year"
            placeholder="2026-2027"
            value={form.academic_year}
            onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
            required
          />
          <Select
            label="Department"
            value={form.department_id}
            onChange={(e) => setForm({ ...form, department_id: e.target.value })}
            required
          >
            <option value="">Select department</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Class"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
