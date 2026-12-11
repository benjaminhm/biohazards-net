"use client";

import { useMemo, useState } from "react";
import { Building2, Plus, Search, X } from "lucide-react";
import type { JobWorkspace } from "@/lib/cobid/types";
import { calcTotals, formatAUD } from "@/lib/cobid/utils";

interface WorkspacesSidebarProps {
  jobs: JobWorkspace[];
  activeJobId: string | null;
  onSelectJob: (id: string) => void;
  onNewWorkspace?: () => void;
  canCreate: boolean;
  onCloseMobile?: () => void;
}

function summarizeWorkspaceStatus(job: JobWorkspace): {
  label: string;
  dotClass: string;
} {
  if (job.opCos.length === 0) {
    return { label: "Draft", dotClass: "bg-slate-400" };
  }
  const allCompleted = job.opCos.every((o) => o.completionSignedOff);
  if (allCompleted) {
    return { label: "Completed", dotClass: "bg-emerald-500" };
  }
  const anyDepositPaid = job.opCos.some((o) => o.depositStatus === "paid");
  if (anyDepositPaid) {
    return { label: "Active / Funded", dotClass: "bg-emerald-500" };
  }
  const anySigned = job.opCos.some((o) => o.agreementStatus === "signed");
  if (anySigned) {
    return { label: "Signed", dotClass: "bg-sky-500" };
  }
  const anyDispatched = job.opCos.some(
    (o) => o.agreementStatus === "sent_to_client" || o.docStatus === "open"
  );
  if (anyDispatched) {
    return { label: "Sent to Client", dotClass: "bg-amber-500" };
  }
  const allApproved = job.opCos.every((o) => o.scopeStatus === "contractor_approved");
  if (allApproved) {
    return { label: "Ready to Send", dotClass: "bg-indigo-500" };
  }
  return { label: "Scoping", dotClass: "bg-slate-400" };
}

export function WorkspacesSidebar({
  jobs,
  activeJobId,
  onSelectJob,
  onNewWorkspace,
  canCreate,
  onCloseMobile,
}: WorkspacesSidebarProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((job) => {
      const hay = [
        job.reference,
        job.title,
        job.propertyAddress,
        job.suburbState,
        job.clientName,
        job.leadSource,
        ...job.opCos.map((o) => o.companyName),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [jobs, query]);

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Workspaces
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {jobs.length}
            </span>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close workspaces panel"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {canCreate && onNewWorkspace && (
          <button
            type="button"
            onClick={() => {
              onNewWorkspace();
              onCloseMobile?.();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            New Workspace
          </button>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search workspaces…"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-500">
            {jobs.length === 0 ? "No workspaces yet." : "No matching workspaces."}
          </div>
        ) : (
          filtered.map((job) => {
            const isActive = job.id === activeJobId;
            const status = summarizeWorkspaceStatus(job);
            const totalIncGst = job.opCos.reduce(
              (acc, o) => acc + calcTotals(o.lineItems, o.depositPercent, o.variations).totalIncGst,
              0
            );

            return (
              <button
                key={job.id}
                type="button"
                onClick={() => {
                  onSelectJob(job.id);
                  onCloseMobile?.();
                }}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  isActive
                    ? "border-slate-900 bg-slate-50 shadow-xs"
                    : "border-transparent bg-white hover:border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-slate-600">
                    {job.reference}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    <span className={`h-1.5 w-1.5 rounded-full ${status.dotClass}`} />
                    {status.label}
                  </span>
                </div>

                <div className="mt-1 truncate text-xs font-semibold text-slate-900">
                  {job.propertyAddress}
                  {job.suburbState ? `, ${job.suburbState.split(" ")[0]}` : ""}
                </div>

                <div className="mt-0.5 truncate text-[11px] text-slate-500">
                  {job.clientName} · {job.title}
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Building2 className="h-3 w-3" />
                    {job.opCos.length} {job.opCos.length === 1 ? "OpCo" : "OpCos"}
                  </span>
                  {totalIncGst > 0 && (
                    <span className="font-mono font-semibold text-slate-700">
                      {formatAUD(totalIncGst)}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
