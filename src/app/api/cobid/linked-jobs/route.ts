import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveCobidSession } from "@/lib/cobid/session";
import { DOC_TYPE_LABELS, type AssessmentData, type DocType, type OutcomeQuoteRow, type AreaPricingRow } from "@/lib/types";

export interface LinkedQuoteItem {
  id: string;
  code: string;
  description: string;
  unit: string;
  qty: number;
  unitPrice: number;
  category: string;
}

export interface LinkedDocumentSummary {
  id: string;
  type: string;
  label: string;
  createdAt: string;
  printUrl: string;
  fileUrl: string;
}

export async function GET(req: NextRequest) {
  try {
    const session = await resolveCobidSession(req);
    if (!session || session.roleType !== "coordinator") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = createServiceClient();
    const jobId = req.nextUrl.searchParams.get("jobId");

    if (jobId) {
      const [jobRes, photosRes, docsRes, wsRes, runRes] = await Promise.all([
        supabase
          .from("jobs")
          .select(
            "id, job_code, site_address, suburb, state, postcode, client_name, client_email, client_phone, job_type, notes, assessment_data"
          )
          .eq("id", jobId)
          .eq("org_id", session.orgId)
          .maybeSingle(),
        supabase
          .from("photos")
          .select("id, url, caption, category, uploaded_at")
          .eq("job_id", jobId)
          .order("uploaded_at", { ascending: false })
          .limit(60),
        supabase
          .from("documents")
          .select("id, type, file_url, created_at")
          .eq("job_id", jobId)
          .eq("org_id", session.orgId)
          .order("created_at", { ascending: false })
          .limit(40),
        supabase
          .from("cobid_workspaces")
          .select("id, reference, title")
          .eq("org_id", session.orgId)
          .eq("linked_job_id", jobId)
          .order("created_at", { ascending: false }),
        supabase
          .from("quote_line_item_runs")
          .select("id")
          .eq("job_id", jobId)
          .eq("org_id", session.orgId)
          .eq("is_active", true)
          .maybeSingle(),
      ]);

      const jobData = jobRes.data ?? null;
      const quoteItems: LinkedQuoteItem[] = [];

      // 1. Outcome quote rows or area pricing from assessment_data
      const ad = (jobData?.assessment_data ?? null) as AssessmentData | null;
      const outcomeCapture = ad?.outcome_quote_capture;
      const validOutcomes = ((outcomeCapture?.rows ?? []) as OutcomeQuoteRow[]).filter(
        (row) =>
          (row.status === "approved" || row.status === "edited") &&
          Number(row.price) > 0 &&
          Boolean(row.outcome_title?.trim())
      );

      if (outcomeCapture?.mode === "outcomes" && validOutcomes.length > 0) {
        validOutcomes.forEach((row, idx) => {
          quoteItems.push({
            id: `outcome_${idx + 1}`,
            code: `OUT-${String(idx + 1).padStart(2, "0")}`,
            description: `${row.outcome_title}${row.outcome_description ? ` — ${row.outcome_description}` : ""}`,
            unit: "Allow",
            qty: 1,
            unitPrice: Number(row.price) || 0,
            category: row.areas?.join(", ") || "Document Engine Outcome",
          });
        });
      } else if (runRes.data?.id) {
        const { data: runItems } = await supabase
          .from("quote_line_items")
          .select("id, room_name, description, qty, unit, rate, total")
          .eq("run_id", runRes.data.id)
          .eq("job_id", jobId)
          .eq("org_id", session.orgId)
          .is("deleted_at", null)
          .order("room_name", { ascending: true })
          .order("sort_order", { ascending: true });

        (runItems ?? []).forEach((item, idx) => {
          const qty = Math.max(0.01, Number(item.qty) || 1);
          const rate = Number(item.rate) || (Number(item.total) ? Number(item.total) / qty : 0);
          quoteItems.push({
            id: String(item.id),
            code: `DE-${String(idx + 1).padStart(2, "0")}`,
            description: item.room_name
              ? `${item.room_name}: ${item.description}`
              : String(item.description || "Remediation item"),
            unit: String(item.unit || "Allow"),
            qty,
            unitPrice: Math.round(rate * 100) / 100,
            category: String(item.room_name || "Document Engine Quote"),
          });
        });
      }

      // Include area pricing rows if no line items were found yet
      const areaRows = ((outcomeCapture?.area_pricing ?? []) as AreaPricingRow[]).filter(
        (r) => Number(r.total ?? 0) > 0
      );
      if (quoteItems.length === 0 && areaRows.length > 0) {
        areaRows.forEach((r, idx) => {
          const areaLabel =
            (r as unknown as { area?: string; room?: string; label?: string }).area ||
            (r as unknown as { room?: string }).room ||
            (r as unknown as { label?: string }).label ||
            `Area ${idx + 1}`;
          quoteItems.push({
            id: `area_${idx + 1}`,
            code: `AREA-${String(idx + 1).padStart(2, "0")}`,
            description: `${areaLabel} — Surface Remediation`,
            unit: "Allow",
            qty: 1,
            unitPrice: Number(r.total) || 0,
            category: "Surface Area Pricing",
          });
        });
      }

      const documents: LinkedDocumentSummary[] = (docsRes.data ?? []).map((d) => {
        const docType = String(d.type || "document");
        const label =
          (DOC_TYPE_LABELS as Record<string, string>)[docType as DocType] ||
          docType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        const printUrl = `/api/print/${d.id}`;
        return {
          id: String(d.id),
          type: docType,
          label,
          createdAt: String(d.created_at || ""),
          printUrl,
          fileUrl: d.file_url ? String(d.file_url) : printUrl,
        };
      });

      return NextResponse.json({
        job: jobData
          ? {
              id: jobData.id,
              job_code: jobData.job_code,
              site_address: jobData.site_address,
              suburb: jobData.suburb,
              state: jobData.state,
              postcode: jobData.postcode,
              client_name: jobData.client_name,
              client_email: jobData.client_email,
              client_phone: jobData.client_phone,
              job_type: jobData.job_type,
              notes: jobData.notes,
            }
          : null,
        photos: photosRes.data ?? [],
        documents,
        quoteItems,
        workspaces: wsRes.data ?? [],
      });
    }

    const { data, error } = await supabase
      .from("jobs")
      .select("id, job_code, site_address, suburb, state, postcode, client_name, client_email, client_phone, job_type, created_at")
      .eq("org_id", session.orgId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) throw new Error(error.message);
    return NextResponse.json({ jobs: data ?? [] });
  } catch (err) {
    console.error("GET /api/cobid/linked-jobs error:", err);
    return NextResponse.json({ error: "Failed to load jobs" }, { status: 500 });
  }
}
