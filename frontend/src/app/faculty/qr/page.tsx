"use client";

import React, { useCallback, useEffect, useState } from "react";
import { QrCode, RefreshCw, Copy, StopCircle, Users } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { FacultyAssignedSubject, QRSession } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";

export default function FacultyQRPage() {
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<FacultyAssignedSubject[]>([]);
  const [sessions, setSessions] = useState<QRSession[]>([]);
  const [activeSession, setActiveSession] = useState<QRSession | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [expiryMinutes, setExpiryMinutes] = useState(5);
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split("T")[0]);
  const [generating, setGenerating] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      const data = await apiRequest<QRSession[]>("/api/attendance/qr/sessions");
      setSessions(data);
      const firstActive = data.find((s) => s.is_active) || null;
      setActiveSession((prev) =>
        prev ? data.find((s) => s.id === prev.id) || firstActive : firstActive
      );
    } catch {
      // silent refresh error
    }
  }, []);

  useEffect(() => {
    apiRequest<FacultyAssignedSubject[]>("/api/faculty/subjects").then((data) => {
      setSubjects(data);
      if (data.length > 0) setSubjectId(String(data[0].subject_id));
    });
    loadSessions();
  }, [loadSessions]);

  // Auto-refresh scan count every 8 seconds while an active QR exists
  useEffect(() => {
    const id = setInterval(loadSessions, 8000);
    return () => clearInterval(id);
  }, [loadSessions]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) return;
    const subj = subjects.find((s) => String(s.subject_id) === subjectId);
    setGenerating(true);
    try {
      const created = await apiRequest<QRSession>("/api/attendance/qr/generate", {
        method: "POST",
        body: JSON.stringify({
          subject_id: Number(subjectId),
          class_id: subj?.class_id || null,
          session_date: sessionDate,
          expiry_minutes: Number(expiryMinutes),
        }),
      });
      setActiveSession(created);
      setSessions((prev) => [created, ...prev]);
      toast("QR attendance session created");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to generate QR", "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleClose = async (sessionId: number) => {
    try {
      await apiRequest(`/api/attendance/qr/${sessionId}/close`, { method: "POST" });
      toast("QR session closed");
      loadSessions();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to close session", "error");
    }
  };

  const copyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    toast("Session code copied");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader
            title="Generate QR Code"
            description="Create a time-limited QR code for students to scan."
          />
          <CardBody>
            <form onSubmit={handleGenerate} className="space-y-4">
              <Select
                label="Subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                required
              >
                {subjects.map((s) => (
                  <option key={s.assignment_id} value={s.subject_id}>
                    {s.subject_code} — {s.subject_name}
                  </option>
                ))}
              </Select>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Session Date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  required
                />
                <Input
                  label="Expires In (mins)"
                  type="number"
                  min={1}
                  max={60}
                  value={expiryMinutes}
                  onChange={(e) => setExpiryMinutes(Number(e.target.value))}
                  required
                />
              </div>
              <Button type="submit" loading={generating} className="w-full" size="lg">
                <QrCode className="h-4 w-4" />
                Generate Live QR Code
              </Button>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent Sessions"
            action={
              <Button variant="ghost" size="sm" onClick={loadSessions}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            }
          />
          <div className="divide-y divide-slate-100">
            {sessions.length ? (
              sessions.slice(0, 6).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSession(s)}
                  className={`flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-slate-50 cursor-pointer ${
                    activeSession?.id === s.id ? "bg-indigo-50/50" : ""
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {s.subject_code} — {s.session_date}
                    </p>
                    <p className="font-mono text-xs text-slate-500">{s.token}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      {s.scanned_count} scans
                    </span>
                    <Badge variant={s.is_active ? "active" : "inactive"}>
                      {s.is_active ? "Live" : "Closed"}
                    </Badge>
                  </div>
                </button>
              ))
            ) : (
              <p className="px-5 py-8 text-center text-sm text-slate-400">
                No QR sessions generated yet.
              </p>
            )}
          </div>
        </Card>
      </div>

      <div className="lg:col-span-3">
        <Card className="h-full">
          <CardHeader
            title={
              activeSession
                ? `${activeSession.subject_code} — ${activeSession.subject_name}`
                : "Live QR Display"
            }
            description={
              activeSession
                ? `Date: ${activeSession.session_date} • Expires: ${new Date(
                    activeSession.expires_at
                  ).toLocaleTimeString()}`
                : "Generate or select a session to display the QR code."
            }
            action={
              activeSession?.is_active && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleClose(activeSession.id)}
                >
                  <StopCircle className="h-3.5 w-3.5" />
                  Close Session
                </Button>
              )
            }
          />
          <CardBody className="flex flex-col items-center justify-center py-10">
            {activeSession?.qr_image_base64 ? (
              <>
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md">
                  <img
                    src={activeSession.qr_image_base64}
                    alt={`QR code for ${activeSession.subject_code}`}
                    className="h-72 w-72 object-contain"
                  />
                </div>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-mono text-sm font-bold text-slate-900">
                    {activeSession.token}
                    <button
                      type="button"
                      onClick={() => copyToken(activeSession.token)}
                      className="text-slate-400 hover:text-indigo-600 cursor-pointer"
                      title="Copy code"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-xl bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
                    <Users className="h-4 w-4" />
                    {activeSession.scanned_count} student(s) checked in
                  </div>
                  <Badge variant={activeSession.is_active ? "active" : "inactive"}>
                    {activeSession.is_active ? "Active" : "Expired / Closed"}
                  </Badge>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center text-center text-slate-400">
                <QrCode className="mb-3 h-14 w-14 opacity-30" />
                <p className="text-sm font-medium">No QR code selected</p>
                <p className="mt-1 text-xs">
                  Use the form on the left to create a live QR code for your class.
                </p>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
