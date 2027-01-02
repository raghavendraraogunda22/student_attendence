"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Search, UserCheck } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { Department, Faculty } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Input, Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

export default function FacultyPage() {
  const { toast } = useToast();
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Faculty | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    phone: "",
    employee_id: "",
    designation: "Assistant Professor",
    department_id: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      const [fac, depts] = await Promise.all([
        apiRequest<Faculty[]>(`/api/admin/faculty${qs}`),
        apiRequest<Department[]>("/api/admin/departments"),
      ]);
      setFaculty(fac);
      setDepartments(depts);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load faculty", "error");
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
      employee_id: "",
      designation: "Assistant Professor",
      department_id: departments[0]?.id ? String(departments[0].id) : "",
    });
    setModalOpen(true);
  };

  const openEdit = (f: Faculty) => {
    setEditing(f);
    setForm({
      full_name: f.full_name,
      email: f.email,
      password: "",
      phone: f.phone || "",
      employee_id: f.employee_id,
      designation: f.designation || "",
      department_id: f.department_id ? String(f.department_id) : "",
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
          employee_id: form.employee_id,
          designation: form.designation,
          department_id: form.department_id ? Number(form.department_id) : 0,
        };
        if (form.password) payload.password = form.password;
        await apiRequest(`/api/admin/faculty/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast("Faculty updated");
      } else {
        await apiRequest("/api/admin/faculty", {
          method: "POST",
          body: JSON.stringify({
            ...form,
            department_id: form.department_id ? Number(form.department_id) : null,
          }),
        });
        toast("Faculty account created");
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (f: Faculty) => {
    if (!confirm(`Delete faculty member "${f.full_name}"?`)) return;
    try {
      await apiRequest(`/api/admin/faculty/${f.id}`, { method: "DELETE" });
      toast("Faculty member deleted");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Faculty Directory"
          description="Add, edit, or remove faculty accounts and view assigned subjects."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search faculty..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add Faculty
              </Button>
            </div>
          }
        />
        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </div>
        ) : faculty.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={UserCheck}
              title="No faculty found"
              description="Create faculty accounts so they can mark attendance and generate QR codes."
              action={<Button onClick={openCreate}>Add Faculty</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Employee ID</th>
                  <th className="px-6 py-3">Name & Email</th>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-6 py-3">Designation</th>
                  <th className="px-4 py-3 text-center">Subjects</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {faculty.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                      {f.employee_id}
                    </td>
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-slate-900">{f.full_name}</p>
                      <p className="text-xs text-slate-500">{f.email}</p>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{f.department_name || "—"}</td>
                    <td className="px-6 py-3.5 text-slate-600">{f.designation || "—"}</td>
                    <td className="px-4 py-3.5 text-center font-medium">
                      {f.assigned_subjects_count}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variant={f.is_active ? "active" : "inactive"}>
                        {f.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(f)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(f)}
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
        title={editing ? "Edit Faculty Member" : "Add Faculty Member"}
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
              label="Employee ID"
              placeholder="FAC-1004"
              value={form.employee_id}
              onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Designation"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
            />
            <Input
              label="Phone (optional)"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <Select
            label="Department"
            value={form.department_id}
            onChange={(e) => setForm({ ...form, department_id: e.target.value })}
          >
            <option value="">No department</option>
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
              {editing ? "Save Changes" : "Create Faculty"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
