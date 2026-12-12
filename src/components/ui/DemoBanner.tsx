"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { DEMO_DATA_DISCLAIMER } from "@/modules/demo/frontend-demo-data";

export function DemoBanner({
  title = "Frontend Demonstration Mode",
  message = DEMO_DATA_DISCLAIMER,
  actionNotice,
}: {
  title?: string;
  message?: string;
  actionNotice?: string | null;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <span className="font-bold">{title}:</span> {message}
        </div>
      </div>
      {actionNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-950"
        >
          {actionNotice}
        </div>
      )}
    </div>
  );
}
