"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, BookOpen, Link2 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type {
  Assignment,
  ClassRoom,
  Department,
  Faculty,
  Subject,
} from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Input, Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

export default function SubjectsPage() {
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  const [subjectModal, setSubjectModal] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    code: "",
    credits: 3,
    semester: 1,
    department_id: "",
    class_id: "",
  });

  const [assignModal, setAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({
    faculty_id: "",
    subject_id: "",
    class_id: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, d, c, f, a] = await Promise.all([
        apiRequest<Subject[]>("/api/admin/subjects"),
        apiRequest<Department[]>("/api/admin/departments"),
        apiRequest<ClassRoom[]>("/api/admin/classes"),
        apiRequest<Faculty[]>("/api/admin/faculty"),
        apiRequest<Assignment[]>("/api/admin/assignments"),
      ]);
      setSubjects(s);
      setDepartments(d);
      setClasses(c);
      setFaculty(f);
      setAssignments(a);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load data", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateSubject = () => {
    setEditing(null);
    setForm({
      name: "",
      code: "",
      credits: 3,
      semester: 1,
      department_id: departments[0]?.id ? String(departments[0].id) : "",
      class_id: "",
    });
    setSubjectModal(true);
  };

  const openEditSubject = (s: Subject) => {
    setEditing(s);
    setForm({
      name: s.name,
      code: s.code,
      credits: s.credits,
      semester: s.semester,
      department_id: String(s.department_id),
      class_id: s.class_id ? String(s.class_id) : "",
    });
    setSubjectModal(true);
  };

  const handleSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: form.name,
      code: form.code,
      credits: Number(form.credits),
      semester: Number(form.semester),
      department_id: Number(form.department_id),
      class_id: form.class_id ? Number(form.class_id) : null,
    };
    try {
      if (editing) {
        await apiRequest(`/api/admin/subjects/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify({ ...payload, class_id: payload.class_id ?? 0 }),
        });
        toast("Subject updated");
      } else {
        await apiRequest("/api/admin/subjects", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast("Subject created");
      }
      setSubjectModal(false);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSubject = async (s: Subject) => {
    if (!confirm(`Delete subject "${s.name}" (${s.code})?`)) return;
    try {
      await apiRequest(`/api/admin/subjects/${s.id}`, { method: "DELETE" });
      toast("Subject deleted");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  const openAssignModal = (subjectId?: number) => {
    const subj = subjects.find((x) => x.id === subjectId);
    setAssignForm({
      faculty_id: faculty[0]?.id ? String(faculty[0].id) : "",
      subject_id: subjectId ? String(subjectId) : subjects[0]?.id ? String(subjects[0].id) : "",
      class_id: subj?.class_id ? String(subj.class_id) : "",
    });
    setAssignModal(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest("/api/admin/assignments", {
        method: "POST",
        body: JSON.stringify({
          faculty_id: Number(assignForm.faculty_id),
          subject_id: Number(assignForm.subject_id),
          class_id: assignForm.class_id ? Number(assignForm.class_id) : null,
        }),
      });
      toast("Faculty assigned to subject");
      setAssignModal(false);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Assignment failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAssignment = async (a: Assignment) => {
    if (!confirm(`Remove ${a.faculty_name} from ${a.subject_code}?`)) return;
    try {
      await apiRequest(`/api/admin/assignments/${a.id}`, { method: "DELETE" });
      toast("Assignment removed");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to remove assignment", "error");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Subjects"
          description="Manage courses and assign them to classes and faculty members."
          action={
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => openAssignModal()}>
                <Link2 className="h-4 w-4" />
                Assign Faculty
              </Button>
              <Button onClick={openCreateSubject} disabled={departments.length === 0}>
                <Plus className="h-4 w-4" />
                Add Subject
              </Button>
            </div>
          }
        />
        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          </div>
        ) : subjects.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={BookOpen}
              title="No subjects yet"
              description="Add subjects and assign faculty members so attendance can be recorded."
              action={<Button onClick={openCreateSubject}>Add Subject</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Code</th>
                  <th className="px-6 py-3">Subject Name</th>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-6 py-3">Class</th>
                  <th className="px-4 py-3 text-center">Credits</th>
                  <th className="px-6 py-3">Assigned Faculty</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjects.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                      {s.code}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{s.name}</td>
                    <td className="px-6 py-3.5 text-slate-600">{s.department_name || "—"}</td>
                    <td className="px-6 py-3.5 text-slate-600">{s.class_name || "Unassigned"}</td>
                    <td className="px-4 py-3.5 text-center">{s.credits}</td>
                    <td className="px-6 py-3.5">
                      {s.assigned_faculty.length ? (
                        <div className="flex flex-wrap gap-1">
                          {s.assigned_faculty.map((name) => (
                            <Badge key={name} variant="info">
                              {name}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">None assigned</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openAssignModal(s.id)}
                          title="Assign Faculty"
                        >
                          <Link2 className="h-3.5 w-3.5 text-indigo-600" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => openEditSubject(s)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteSubject(s)}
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

      {/* Faculty Assignments Table */}
      <Card>
        <CardHeader
          title="Faculty–Subject Assignments"
          description="Active mappings controlling which faculty can mark attendance for each subject."
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Faculty</th>
                <th className="px-6 py-3">Subject</th>
                <th className="px-6 py-3">Class</th>
                <th className="px-6 py-3">Department</th>
                <th className="px-6 py-3 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assignments.length ? (
                assignments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-slate-900">{a.faculty_name}</p>
                      <p className="font-mono text-xs text-slate-400">{a.faculty_employee_id}</p>
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="font-mono text-xs font-semibold text-indigo-600">
                        {a.subject_code}
                      </span>{" "}
                      — {a.subject_name}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{a.class_name || "All"}</td>
                    <td className="px-6 py-3.5 text-slate-600">{a.department_name || "—"}</td>
                    <td className="px-6 py-3.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteAssignment(a)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    No faculty assignments created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Subject Modal */}
      <Modal
        open={subjectModal}
        onClose={() => setSubjectModal(false)}
        title={editing ? "Edit Subject" : "Add Subject"}
      >
        <form onSubmit={handleSubjectSubmit} className="space-y-4">
          <Input
            label="Subject Name"
            placeholder="e.g., Data Structures & Algorithms"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Code"
              placeholder="CS201"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
            <Input
              label="Credits"
              type="number"
              min={1}
              max={10}
              value={form.credits}
              onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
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
          <Select
            label="Class (optional)"
            value={form.class_id}
            onChange={(e) => setForm({ ...form, class_id: e.target.value })}
          >
            <option value="">No specific class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} - {c.section}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSubjectModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Subject"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Faculty Modal */}
      <Modal
        open={assignModal}
        onClose={() => setAssignModal(false)}
        title="Assign Subject to Faculty"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          <Select
            label="Faculty Member"
            value={assignForm.faculty_id}
            onChange={(e) => setAssignForm({ ...assignForm, faculty_id: e.target.value })}
            required
          >
            <option value="">Select faculty</option>
            {faculty.map((f) => (
              <option key={f.id} value={f.id}>
                {f.full_name} ({f.employee_id})
              </option>
            ))}
          </Select>
          <Select
            label="Subject"
            value={assignForm.subject_id}
            onChange={(e) => setAssignForm({ ...assignForm, subject_id: e.target.value })}
            required
          >
            <option value="">Select subject</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </Select>
          <Select
            label="Class (optional)"
            value={assignForm.class_id}
            onChange={(e) => setAssignForm({ ...assignForm, class_id: e.target.value })}
          >
            <option value="">Use subject&apos;s default class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} - {c.section}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAssignModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Assign Faculty
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
