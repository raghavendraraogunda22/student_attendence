"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, QrCode, StopCircle, AlertCircle } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { AttendanceRecord } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

export default function StudentScanQRPage() {
  const { toast } = useToast();
  const [tokenInput, setTokenInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    type: "success" | "error";
    message: string;
    record?: AttendanceRecord;
  } | null>(null);
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  const submitToken = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setSubmitting(true);
    setResult(null);
    try {
      const res = await apiRequest<{ message: string; record: AttendanceRecord }>(
        "/api/attendance/qr/scan",
        {
          method: "POST",
          body: JSON.stringify({ token: clean }),
        }
      );
      setResult({ type: "success", message: res.message, record: res.record });
      toast(res.message);
      setTokenInput("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to mark attendance";
      setResult({ type: "error", message: msg });
      toast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const startCamera = async () => {
    setResult(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode("qr-reader");
      scannerRef.current = qr;
      setScanning(true);
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopCamera();
          submitToken(decodedText);
        },
        () => {
          // ignore frame decode misses
        }
      );
    } catch {
      setScanning(false);
      toast(
        "Camera unavailable or permission denied. You can enter the session code manually below.",
        "error"
      );
    }
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader
          title="Scan QR Code"
          description="Use your device camera or enter the session code displayed by your faculty."
        />
        <CardBody className="space-y-6">
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6">
            <div id="qr-reader" className="w-full max-w-xs overflow-hidden rounded-xl" />
            {!scanning ? (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                  <QrCode className="h-7 w-7" />
                </div>
                <p className="text-sm font-medium text-slate-700">
                  Ready to scan your classroom QR code
                </p>
                <Button onClick={startCamera}>
                  <Camera className="h-4 w-4" />
                  Start Camera Scanner
                </Button>
              </div>
            ) : (
              <div className="mt-4">
                <Button variant="danger" size="sm" onClick={stopCamera}>
                  <StopCircle className="h-4 w-4" />
                  Stop Camera
                </Button>
              </div>
            )}
          </div>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 text-xs font-medium uppercase text-slate-400">
              Or enter session code manually
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitToken(tokenInput);
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <Input
                label="QR Session Code"
                placeholder="e.g., ATD-AbCdEf123456"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                required
              />
            </div>
            <Button type="submit" loading={submitting} size="lg">
              Mark Present
            </Button>
          </form>

          {result && (
            <div
              className={`rounded-xl border p-4 ${
                result.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {result.type === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                )}
                <div className="text-sm">
                  <p className="font-semibold">{result.message}</p>
                  {result.record && (
                    <p className="mt-1 text-xs opacity-80">
                      {result.record.subject_code} — {result.record.date} • Marked via QR
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
