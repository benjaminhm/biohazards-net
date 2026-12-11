/*
 * lib/types.ts
 *
 * Central type definitions for the entire application.
 * Every major domain entity — Jobs, Documents, Assessments, Orgs, Permissions —
 * lives here. Import from this file rather than defining local types.
 *
 * Key architecture decisions:
 * - org_id is the multi-tenancy partition key on every table.
 * - TeamCapabilities drives all UI gating; never check role === 'admin' in
 *   components — check the relevant capability instead.
 * - ALL_CAPABILITIES is assigned to admins; members receive
 *   DEFAULT_MEMBER_CAPABILITIES merged with their custom capabilities from DB.
 * - AssessmentData is stored as a JSON column on the jobs table.
 */

import type { FixedCharges, RecordSummary } from '@/lib/fixedCharges'
import type { TradingNameId } from '@/lib/tradingNames'

export type JobStatus =
  | 'lead'
  | 'assessed'
  | 'quoted'
  | 'accepted'
  | 'scheduled'
  | 'underway'
  | 'completed'
  | 'report_sent'
  | 'paid'

export type JobUrgency = 'standard' | 'urgent' | 'emergency'

export type JobType =
  | 'crime_scene'
  | 'hoarding'
  | 'mold'
  | 'sewage'
  | 'trauma'
  | 'unattended_death'
  | 'flood'
  | 'other'

/** 'untagged' is a neutral bucket: never pulled into documents by category, only when picked into a section. */
export type PhotoCategory = 'before' | 'during' | 'after' | 'assessment' | 'untagged'
export type PhotoCapturePhase = 'assessment' | 'progress'

export type DocType =
  | 'iaq_multi'
  | 'quote'
  | 'sow'
  | 'assessment_document'
  | 'swms'
  | 'authority_to_proceed'
  | 'engagement_agreement'
  | 'report'
  | 'certificate_of_decontamination'
  | 'waste_disposal_manifest'
  | 'statement_of_accounts'
  | 'payment_reminder'
  | 'house_survey'
  | 'jsa'
  | 'nda'
  | 'risk_assessment'
  | 'company_letter'
  | 'company_letterhead'
  | 'contents_clearance_quote'
  | 'surface_area_cleaning_quote'
  | 'biohazard_cleaning_quote'
  | 'instant_quote'

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  iaq_multi:                  'Assessment / Scope / Quote',
  quote:                      'Quote/Estimate',
  sow:                        'Scope of Work',
  assessment_document:        'Assessment & Recommendations',
  swms:                       'SWMS',
  authority_to_proceed:       'Authority to Proceed',
  engagement_agreement:       'Engagement Agreement',
  report:                     'Post Remediation Evaluation',
  certificate_of_decontamination: 'Certificate of Decontamination',
  waste_disposal_manifest:    'Contents Disposal Record',
  statement_of_accounts:      'Statement of Accounts',
  payment_reminder:           'Payment Reminder',
  house_survey:               'House Survey',
  jsa:                        'Job Safety Analysis',
  nda:                        'Non-Disclosure Agreement',
  risk_assessment:            'Risk Assessment',
  company_letter:             'Company Letter',
  company_letterhead:         'Company Letterhead',
  contents_clearance_quote:   'Contents Clearance Quote',
  surface_area_cleaning_quote: 'Surface Area Cleaning Quote',
  biohazard_cleaning_quote:   'Biohazard Cleaning Quote',
  instant_quote:              'Fast Quote',
}

/**
 * Remediation workflow phases — the 10 sequential sub-tabs under Job Home
 * (see HOME_SECTIONS in app/jobs/[id]/page.tsx) and the doc bucket taxonomy
 * used by the Docs tab "Generate Documents" accordions.
 *
 * Order matches the real workflow: intake → survey → scope → price →
 * contract → compliance → plan → execute → verify → retrospect.
 *
 * Historical names: 'assess' became 'onsite_assessment'; 'prepare' became
 * 'plan' (and its compliance docs moved to 'safety_compliance'); 'reflect'
 * became 'review'. 'scope_of_work', 'legal', 'safety_compliance', and
 * 'verify' are new buckets introduced by the 10-phase split.
 */
export type DocWorkflowPhaseId =
  | 'initial_contact'
  | 'onsite_assessment'
  | 'scope_of_work'
  | 'quote'
  | 'legal'
  | 'safety_compliance'
  | 'plan'
  | 'execute'
  | 'verify'
  | 'review'

export interface DocTypeGroup {
  id: DocWorkflowPhaseId
  label: string
  types: DocType[]
}

export const DOC_TYPE_GROUPS: DocTypeGroup[] = [
  {
    id: 'initial_contact',
    label: '1. Initial Contact',
    types: [],
  },
  {
    id: 'onsite_assessment',
    label: '2. Onsite Assessment',
    types: ['assessment_document', 'house_survey'],
  },
  {
    id: 'scope_of_work',
    label: '3. Scope of Work',
    types: ['sow'],
  },
  {
    id: 'quote',
    label: '4. Quote',
    types: ['instant_quote', 'quote', 'biohazard_cleaning_quote', 'contents_clearance_quote', 'surface_area_cleaning_quote'],
  },
  {
    id: 'legal',
    label: '5. Legal',
    types: ['engagement_agreement', 'nda'],
  },
  {
    id: 'safety_compliance',
    label: '6. Safety and Compliance',
    types: ['authority_to_proceed', 'swms', 'jsa', 'risk_assessment'],
  },
  {
    id: 'plan',
    label: '7. Plan',
    types: [],
  },
  {
    id: 'execute',
    label: '8. Contents Disposal Record',
    types: ['waste_disposal_manifest'],
  },
  {
    id: 'verify',
    label: '9. Verify',
    types: ['report', 'certificate_of_decontamination', 'statement_of_accounts', 'payment_reminder'],
  },
  {
    id: 'review',
    label: '10. Review',
    types: [],
  },
]

/* A single contaminated zone within a job site */
export interface Area {
  name: string
  /** Photos chosen from the job's folder for this area, in order. Unset: photos with this area's name. */
  photo_ids?: string[]
  /** Progress photos chosen for this room, in order. Unset: photos tagged during / after with this area's name. */
  during_photo_ids?: string[]
  after_photo_ids?: string[]
  /** Floor area in square metres. Auto-derived from length_m × width_m when both
   *  are set, but stored explicitly so legacy areas (without dimensions) and
   *  irregular rooms can keep a manual value. Foundation for per-sqm quoting. */
  sqm: number
  /** Room length in metres. Optional — only present once dimensions are captured.
   *  For multi-name areas with `subzones` set, these top-level dims are ignored
   *  by all downstream surface / volume calculations. */
  length_m?: number
  /** Room width in metres. */
  width_m?: number
  /** Room ceiling height in metres. Used for volume-based services (fogging, etc). */
  height_m?: number
  hazard_level: number
  description: string
  note?: string
  /** Per-room dimensions for multi-name areas (e.g. "Master bedroom + Ensuite +
   *  Walk-in robe"). When non-empty, each subzone has its own L × W × H and the
   *  area's effective floor / walls / ceiling / volume are sums across all
   *  subzones. The subzone `name` corresponds to one of the area's name parts
   *  (see splitAreaName / joinAreaName); helpers in src/lib/areaSubzones.ts
   *  keep this array in lockstep with the area's chip-based name. */
  subzones?: AreaSubzone[]
}

/** A single sub-room within a multi-name Area. The {L,W,H} apply to this sub-
 *  room only; the parent Area aggregates surfaces by summing across subzones. */
export interface AreaSubzone {
  /** Stable client-generated id (used as a React key and as a stable handle
   *  across name renames). */
  id: string
  /** Sub-room name; mirrors one of the area's name chips. */
  name: string
  length_m: number
  width_m: number
  height_m: number
}

/* Freeform key-value pairs captured on the assessment — insurance details,
   claim numbers, access codes, etc. Rendered in documents as additional fields. */
export interface CustomField {
  label: string
  value: string
}

/** Inferred risk line from Presentation (checklists, areas, photos) — see `derivePresentationRisks`. */
export interface DerivedRiskLine {
  id: string
  group: 'checklist' | 'site' | 'areas' | 'evidence'
  label: string
  detail: string
}

/** Technician HITL: confirms whether each derived risk applies to this job */
export interface RiskHitlItem {
  id: string
  /** null = not yet reviewed; true = confirmed present; false = not applicable / not present */
  confirmed: boolean | null
  notes?: string
}

export interface RisksHitl {
  items: RiskHitlItem[]
  last_reviewed_at?: string | null
}

/**
 * Sight-unseen / limited-information quote brief captured from staff voice notes.
 * Legacy: the box that edited it is gone from Onsite Assessment (the Fast Quote above BCQ replaced it, see
 * lib/instantQuote.ts). Jobs that used it keep the data; the legacy Quote/Estimate suggester still reads it.
 */
export interface FastQuoteCapture {
  enabled: boolean
  /** Client-supplied photos chosen from the job's folder. Unset: photos loaded as "Fast Quote". */
  photo_ids?: string[]
  transcript: string
  limitations_acknowledged: boolean
  updated_at?: string | null
}

/** AI-extracted hazard phrases from Presentation data (Risks tab bubbles) */
export type SuggestedRiskCategory =
  | 'biological'
  | 'chemical'
  | 'physical'
  | 'environmental'
  | 'operational'

export interface SuggestedRiskAiItem {
  id: string
  label: string
  category: SuggestedRiskCategory
  /** For risk chips: approved hazard chip ids this risk was derived from (AI Identify/Generate). */
  source_hazard_ids?: string[]
}

export interface SuggestedRisksAi {
  items: SuggestedRiskAiItem[]
  generated_at: string
}

/** AI-suggested hazard themes from presenting risks (same chip shape as risks). Storage key name unchanged. */
export interface SuggestedBiohazardsAi {
  items: SuggestedRiskAiItem[]
  generated_at: string
}

/**
 * Audience the recommendation is targeted at — informs tone when recommendations
 * are later pulled into Company Letter, reports, or invoice commentary.
 */
export type RecommendationAudience = 'client' | 'insurer' | 'occupant' | 'internal'

/**
 * A single action-oriented recommendation chip (e.g. "Replace affected plasterboard in bathroom").
 * `rationale` is optional and lets downstream docs quote the *why* alongside the action.
 */
export interface RecommendationItem {
  id: string
  label: string
  audience: RecommendationAudience
  rationale?: string
}

export interface SuggestedRecommendationsAi {
  items: RecommendationItem[]
  generated_at: string
}

/**
 * Remediation-equipment taxonomy used by the org catalogue and the job checklist.
 * Kept narrow and domain-specific so category filters stay useful in the UI.
 */
export type EquipmentCategory =
  | 'ppe'
  | 'containment'
  | 'cleaning'
  | 'air'
  | 'tools'
  | 'instruments'
  | 'waste'
  | 'other'

export const EQUIPMENT_CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  ppe:         'PPE',
  containment: 'Containment',
  cleaning:    'Cleaning',
  air:         'Air handling',
  tools:       'Tools',
  instruments: 'Instruments',
  waste:       'Waste handling',
  other:       'Other',
}

/**
 * Org-level equipment catalogue entry (stored on company_profile.equipment_catalogue).
 * `archived` soft-hides the row from new jobs while preserving historical job references.
 */
export interface EquipmentCatalogueItem {
  id: string
  name: string
  category: EquipmentCategory
  notes?: string
  archived?: boolean
  created_at?: string
}

/** AI-inferred equipment chip surfaced on the job Equipment tab (before HITL add). */
export interface SuggestedEquipmentItem {
  id: string
  name: string
  category: EquipmentCategory
  rationale?: string
  /** If the AI matched this suggestion to an existing catalogue entry, its id. */
  catalogue_id?: string
}

export interface SuggestedEquipmentAi {
  items: SuggestedEquipmentItem[]
  generated_at: string
}

/** Ad-hoc equipment used on a job that is NOT (yet) in the org catalogue. */
export interface AdhocEquipmentItem {
  id: string
  name: string
  category: EquipmentCategory
  notes?: string
}

/* ───────────────────────── Contents inventory ───────────────────────── */

/** High-level taxonomy for personal belongings / household contents. */
export type ContentsCategory =
  | 'furniture'
  | 'electronics'
  | 'clothing'
  | 'kitchenware'
  | 'bedding'
  | 'personal_effects'
  | 'decor'
  | 'appliances'
  | 'documents'
  | 'other'

export const CONTENTS_CATEGORY_LABELS: Record<ContentsCategory, string> = {
  furniture:        'Furniture',
  electronics:      'Electronics',
  clothing:         'Clothing',
  kitchenware:      'Kitchenware',
  bedding:          'Bedding',
  personal_effects: 'Personal effects',
  decor:            'Decor',
  appliances:       'Appliances',
  documents:        'Documents',
  other:            'Other',
}

/** What's happening to the item. Drives quotes, insurance, disposal manifests. */
export type ContentsDisposition = 'salvage' | 'decontaminate' | 'discard' | 'undetermined'

export const CONTENTS_DISPOSITION_LABELS: Record<ContentsDisposition, string> = {
  salvage:        'Salvage (no clean needed)',
  decontaminate:  'Decontaminate',
  discard:        'Discard',
  undetermined:   'Undetermined',
}

export interface ContentsItem {
  id: string
  /** Free-text room label. Prefer matching an Area.name but not enforced. */
  room: string
  name: string
  category: ContentsCategory
  quantity: number
  disposition: ContentsDisposition
  notes?: string
  /** Optional replacement value in AUD — used for insurance scopes. */
  replacement_value?: number
  /** Source: 'manual' (tech typed it) | 'ai' (promoted from an AI suggestion). */
  source?: 'manual' | 'ai'
}

export interface SuggestedContentsAi {
  items: ContentsItem[]
  generated_at: string
}

/* ───────────────────────── Structure inventory ──────────────────────── */

/** Building-element taxonomy for structural assessment. */
export type StructureElement =
  | 'wall'
  | 'ceiling'
  | 'floor'
  | 'subfloor'
  | 'framing'
  | 'insulation'
  | 'drywall'
  | 'tile'
  | 'carpet'
  | 'hvac'
  | 'plumbing'
  | 'electrical'
  | 'roof'
  | 'window'
  | 'door'
  | 'cabinetry'
  | 'other'

export const STRUCTURE_ELEMENT_LABELS: Record<StructureElement, string> = {
  wall:       'Wall',
  ceiling:    'Ceiling',
  floor:      'Floor',
  subfloor:   'Subfloor',
  framing:    'Framing',
  insulation: 'Insulation',
  drywall:    'Drywall / plaster',
  tile:       'Tile',
  carpet:     'Carpet',
  hvac:       'HVAC',
  plumbing:   'Plumbing',
  electrical: 'Electrical',
  roof:       'Roof',
  window:     'Window',
  door:       'Door',
  cabinetry:  'Cabinetry',
  other:      'Other',
}

export type StructureCondition = 'intact' | 'affected' | 'heavily_affected' | 'compromised'

export const STRUCTURE_CONDITION_LABELS: Record<StructureCondition, string> = {
  intact:            'Intact',
  affected:          'Affected',
  heavily_affected:  'Heavily affected',
  compromised:       'Compromised',
}

export type StructureAction = 'monitor' | 'clean' | 'remediate' | 'replace' | 'demolish'

export const STRUCTURE_ACTION_LABELS: Record<StructureAction, string> = {
  monitor:    'Monitor',
  clean:      'Clean',
  remediate:  'Remediate',
  replace:    'Replace',
  demolish:   'Demolish',
}

export interface StructureItem {
  id: string
  /** Free-text room label; prefer Area.name where applicable. */
  room: string
  element: StructureElement
  condition: StructureCondition
  action: StructureAction
  notes?: string
  source?: 'manual' | 'ai'
}

export interface SuggestedStructureAi {
  items: StructureItem[]
  generated_at: string
}

/* ───────────────────────── Chemicals ─────────────────────────────── */

/** Simplified hazard classification. We don't try to capture full GHS — just
 *  the operationally-meaningful buckets a remediation tech cares about. */
export type ChemicalHazardClass =
  | 'corrosive'
  | 'flammable'
  | 'toxic'
  | 'oxidiser'
  | 'biohazard'
  | 'irritant'
  | 'health_hazard'
  | 'environmental'
  | 'compressed_gas'
  | 'other'

export const CHEMICAL_HAZARD_CLASS_LABELS: Record<ChemicalHazardClass, string> = {
  corrosive:       'Corrosive',
  flammable:       'Flammable',
  toxic:           'Toxic',
  oxidiser:        'Oxidiser',
  biohazard:       'Biohazard',
  irritant:        'Irritant',
  health_hazard:   'Health hazard',
  environmental:   'Environmental',
  compressed_gas:  'Compressed gas',
  other:           'Other',
}

/** How the chemical is applied on the job — drives PPE and SWMS guidance. */
export type ChemicalApplication =
  | 'surface_wipe'
  | 'spray'
  | 'fogging'
  | 'immersion'
  | 'injection'
  | 'poultice'
  | 'other'

export const CHEMICAL_APPLICATION_LABELS: Record<ChemicalApplication, string> = {
  surface_wipe: 'Surface wipe',
  spray:        'Spray',
  fogging:      'Fogging',
  immersion:    'Immersion',
  injection:    'Injection',
  poultice:     'Poultice',
  other:        'Other',
}

/** Structured SDS extract. This is what the AI-driven parser produces. We
 *  persist it on the catalogue row so future jobs can read the last-parsed
 *  PPE / first-aid summary without re-running Claude. */
export interface SdsParsed {
  product_name: string
  manufacturer?: string
  active_ingredient?: string
  hazard_classes: ChemicalHazardClass[]
  signal_word?: 'danger' | 'warning' | null
  /** Short strings pulled from SDS Section 8 — one per line. */
  ppe_required: string[]
  /** Short paragraph from Section 4. */
  first_aid_summary?: string
  /** Short paragraph summarising Section 7 handling guidance. */
  handling_precautions?: string
  parsed_at: string
  source_filename?: string
}

/** Org-level chemicals catalogue row. Mirrors EquipmentCatalogueItem. */
export interface ChemicalCatalogueItem {
  id: string
  name: string
  manufacturer?: string
  active_ingredient?: string
  hazard_classes: ChemicalHazardClass[]
  notes?: string
  /** Supabase storage path in the `company-assets` bucket, e.g. sds/{org}/{id}.pdf */
  sds_path?: string
  /** Original filename at upload time, for UX. */
  sds_filename?: string
  /** Most-recent parsed SDS data; tech can re-upload to refresh. */
  sds_parsed?: SdsParsed
  archived?: boolean
  created_at?: string
}

/** Per-job use of a catalogue chemical. Catalogue tick alone isn't enough:
 *  dilution and application differ job-to-job, so we capture them here. */
export interface JobChemicalUse {
  catalogue_id: string
  application: ChemicalApplication
  /** "1:10", "neat", "50 ppm" — free-text, technician discretion. */
  dilution?: string
  notes?: string
}

/** Ad-hoc chemical used on this job that is NOT in the org catalogue. */
export interface AdhocChemicalItem {
  id: string
  name: string
  hazard_classes: ChemicalHazardClass[]
  application: ChemicalApplication
  dilution?: string
  notes?: string
}

/** AI suggestion row. May reference catalogue_id when a match was found. */
export interface SuggestedChemicalItem {
  id: string
  name: string
  hazard_classes: ChemicalHazardClass[]
  application: ChemicalApplication
  dilution?: string
  rationale?: string
  catalogue_id?: string
}

export interface SuggestedChemicalsAi {
  items: SuggestedChemicalItem[]
  generated_at: string
}

export type PreflightResult = 'go' | 'go_with_conditions' | 'no_go'

export type PreflightCriticalControlId =
  | 'scope_confirmed'
  | 'swms_jsa_current_and_briefed'
  | 'isolation_containment_plan'
  | 'ppe_rpe_fit_test_met'
  | 'waste_chain_disposal_confirmed'
  | 'authority_to_proceed_documented'
  | 'emergency_escalation_contacts'

export type PreflightOperationalId =
  | 'equipment_staged_tested'
  | 'materials_consumables_available'
  | 'access_keys_induction'
  | 'utilities_ventilation_isolation_points'
  | 'site_conditions_acceptable'
  | 'stakeholder_issues_mitigated'

export interface PreflightCheckItem {
  checked: boolean
  notes?: string
  not_applicable?: boolean
}

export interface PreflightChecklistHeader {
  job_id: string
  site_address: string
  client_contact: string
  preflight_datetime: string
  supervisor_name: string
}

export interface PreflightChecklistSections {
  critical: Record<PreflightCriticalControlId, PreflightCheckItem>
  operational: Record<PreflightOperationalId, PreflightCheckItem>
}

export interface PreflightChecklistOutcome {
  result: PreflightResult | null
  critical_failure_ids: PreflightCriticalControlId[]
  conditions_notes: string
  approved_by_name: string
  approved_at: string | null
}

export interface PreRemediationPreflightChecklist {
  schema_version: 1
  header: PreflightChecklistHeader
  sections: PreflightChecklistSections
  outcome: PreflightChecklistOutcome
  updated_at: string
}

/** Staff SOW fields aligned with generated SOWContent sections. */
export interface SowCapture {
  objective: string
  scope_work: string
  methodology: string
  timeline: string
  safety: string
  waste: string
  exclusions: string
  caveats: string
}

/** One row in the printed Pathophysiology table. Sourced from the per-job
 *  pathogen reference library (assessment_data.pathogens_capture) — the AI
 *  must NEVER invent rows when no PATHOGEN_REFERENCE is provided. */
export interface PathophysiologyRow {
  /** Common disease name, e.g. "Hepatitis B". */
  disease: string
  /** Causative pathogen, e.g. "Hepatitis B virus (HBV)". Leave blank if
   *  identical to `disease` and no extra info adds value. */
  pathogen?: string
  /** Transmission routes, e.g. "Bloodborne; sexual; perinatal". */
  transmission?: string
  /** Effects on humans — signs, symptoms, complications, mortality where stated. */
  effects?: string
  /** Incubation period, e.g. "30–180 days". */
  incubation?: string
  /** PPE / decontamination notes specific to this pathogen, if the reference states it. */
  ppe?: string
}

/** Assessment → Document tab — internal staff capture (not a separate DocType). */
export interface AssessmentDocumentCapture {
  site_summary: string
  hazards_overview: string
  risks_overview: string
  control_measures: string
  recommendations: string
  limitations: string
  /** Optional disease-reference table populated by the suggester from
   *  uploaded pathogen PDFs. Renders as a table in the printed Assessment
   *  Document; suppressed entirely when empty. */
  pathophysiology_table?: PathophysiologyRow[]
}

export type OutcomeQuoteStatus = 'suggested' | 'approved' | 'rejected' | 'edited'

export interface OutcomeQuoteMetric {
  label: string
  value: string
}

/** Row category within Section 1 ("Mobilisation, Fees & Fixed-Rate Items").
 *  Drives the sub-grouping in the printed quote (Mobilisation, Project
 *  Management, Surcharges, Fixed-fee scopes, Other). Defaults to 'other'
 *  when a row hasn't been classified yet. */
export type OutcomeKind = 'mobilisation' | 'project_mgmt' | 'surcharge' | 'fixed_scope' | 'other'

export interface OutcomeQuoteRow {
  id: string
  areas: string[]
  outcome_title: string
  outcome_description: string
  acceptance_criteria: string
  price: number
  status: OutcomeQuoteStatus
  included: string[]
  excluded: string[]
  assumptions: string[]
  /** HITL-edited visual list of contents/items observed in the linked room(s); not a volume estimate. */
  contents?: string[]
  verification_method: string
  metrics?: OutcomeQuoteMetric[]
  /** Sub-category for Section 1 grouping. Optional for backwards compatibility. */
  kind?: OutcomeKind
}

export interface QuoteAuthorisation {
  access_details: string
  special_conditions: string
  liability_statement: string
  acceptance_statement: string
  accepted_by?: string
  accepted_at?: string
}

export type QuoteGstMode = 'no_gst' | 'inclusive' | 'exclusive'

/** Logical surfaces that share a single set of room dimensions. Walls is one
 *  combined surface (perimeter × height) so the UI stays a 3-line decision. */
export type SurfaceKind = 'floor' | 'walls' | 'ceiling'

/** One surface within a room: include/exclude flag + per-m² rate. Quantities
 *  (`area_m2`) auto-derive from the parent room's L/W/H via `deriveSurfaceAreas`
 *  but are persisted so the printed quote stays stable if the Assessment is
 *  later edited. `total = included ? area_m2 × unit_price_per_sqm : 0`. */
export interface SurfacePricingLine {
  kind: SurfaceKind
  included: boolean
  area_m2: number
  unit_price_per_sqm: number
  total: number
}

/** Per-room pricing row driven by assessment dimensions. Foundation for per-m²
 *  quoting: dimensions and sqm are snapshotted at quote time so the printed
 *  quote stays stable even if the assessment is later edited.
 *
 *  Modern rows carry a `surfaces` array (Floor / Walls / Ceiling) and the
 *  row `total` is the sum of included surface totals.
 *
 *  Legacy rows omit `surfaces` and use the flat `unit_price_per_sqm × sqm`
 *  pricing — they are auto-upgraded on first read by `upgradeLegacyAreaRow`. */
export interface AreaPricingRow {
  /** Area name from assessment_data.areas; also the row identity. */
  area_name: string
  length_m: number
  width_m: number
  height_m: number
  sqm: number
  /** Legacy flat rate. Retained for backward compatibility; modern rows price
   *  via `surfaces[]` and use this only as a default for the floor surface. */
  unit_price_per_sqm: number
  total: number
  /** Per-surface breakdown (Floor / Walls / Ceiling). Present on rows that have
   *  been touched on the Quote tab post-surfaces-launch. */
  surfaces?: SurfacePricingLine[]
}

/** Free-text inclusion / exclusion / assumption bullets that apply to a whole
 *  pricing section (Sections 2 and 3). Section 1 keeps these per-row on each
 *  `OutcomeQuoteRow` because each fee row tends to have its own caveats. */
export interface SectionTerms {
  /** Visual/reported items for this section — not a volume or price estimate. */
  observed_contents?: string[]
  included?: string[]
  excluded?: string[]
  assumptions?: string[]
}

/** Single estimated volume row inside Section 2 (Contents Removal). */
export interface VolumePricingRow {
  /** Free-text label (e.g. "Lounge contents", "Garage skip"). Required. */
  description: string
  /** Optional link to an Area in assessment_data.areas. Empty string for
   *  free-form rows that aren't tied to a room (e.g. "Driveway pile"). */
  area_name?: string
  estimated_volume_m3: number
  notes?: string
}

/** How Section 2 disposal / tip fees are presented on the quote. */
export type VolumeDisposalFeeMode = 'added_for_reimbursement' | 'included_in_fixed'

/** Value-based scope line inside Section 4 (custom / wildcard). */
export interface CustomPricingRow {
  id: string
  scope_title: string
  scope_description: string
  price: number
  status: OutcomeQuoteStatus
  included?: string[]
  excluded?: string[]
  assumptions?: string[]
}

/** Section 2 — Contents Removal pricing block. Bills at a single $/m³ rate
 *  applied to the sum of estimated volumes; actual is measured at uplift and
 *  variation billed at the same rate when `is_estimate = true`. */
export interface VolumePricingBlock {
  rows: VolumePricingRow[]
  unit_price_per_m3: number
  total: number
  /** When true, the printed quote includes the "final volume measured on
   *  uplift; variance billed/credited at the same rate" caveat. */
  is_estimate: boolean
}

/** Independent toggles controlling which pricing axes appear on the Quote tab
 *  and on the printed quote. Data in disabled sections is preserved (so the
 *  toggle is non-destructive) but excluded from totals and document output. */
export interface QuotePricingLayout {
  /** Section 1 — Mobilisation, fees & fixed-rate items (value-based). */
  outcomes_enabled: boolean
  /** Section 2 — Contents removal (per-m³ volume). */
  per_m3_enabled: boolean
  /** Section 3 — Remediation, cleaning & sanitisation (per-m² surfaces). */
  per_sqm_enabled: boolean
  /** Section 4 — Custom / other (user-titled, value-based scope). */
  custom_enabled: boolean
}

export interface OutcomeQuoteCapture {
  mode: 'line_items' | 'outcomes'
  /** Photos chosen from the job's folder for this quote, in order. Unset: the job's "Quote photos". */
  photo_ids?: string[]
  /** Explicit document identity chosen by the user in the Quote/Estimate
   *  builder — drives the doc title, reference prefix, banner colour, and
   *  banner text on the printed/PDF document. When undefined, callers fall
   *  back to inferring from `volume_pricing.is_estimate` so legacy quotes
   *  still get sensible defaults. */
  quote_kind?: 'quote' | 'estimate'
  /** Section 1 rows — value-based fees, mobilisation, surcharges, etc. */
  rows: OutcomeQuoteRow[]
  /** Section-level observed/reported contents and terms for Section 1. */
  outcomes_section_terms?: SectionTerms
  /** Section 3 — per-room/surface pricing rows. */
  area_pricing?: AreaPricingRow[]
  /** Section-level inclusions / exclusions / assumptions for Section 3. */
  area_pricing_terms?: SectionTerms
  /** Lump-sum Section 3 total when per-surface lines are empty or not used. */
  area_pricing_section_total?: number
  /** Section 2 — contents-removal volume pricing block. */
  volume_pricing?: VolumePricingBlock
  /** Lump-sum Section 2 total when per-m³ lines are empty or not used. */
  volume_pricing_section_total?: number
  /** Whether disposal fees are pass-through or bundled into Section 2 fixed pricing. */
  volume_disposal_fee_mode?: VolumeDisposalFeeMode
  /** Disposal fee rate per tonne (reimbursement rate or reference when included). */
  volume_disposal_fee_per_tonne?: number
  /** Section-level inclusions / exclusions / assumptions for Section 2. */
  volume_pricing_terms?: SectionTerms
  /** Section 4 — printed heading (e.g. "Asbestos clearance"). */
  custom_section_title?: string
  /** Section 4 — value-based scope lines from AI or manual entry. */
  custom_section_rows?: CustomPricingRow[]
  /** Section 4 — lump-sum when scope lines are empty or not priced per line. */
  custom_section_total?: number
  /** Section-level terms for Section 4. */
  custom_section_terms?: SectionTerms
  /** Per-job toggle state for the three pricing axes. Optional: when absent,
   *  callers infer defaults from which section data exists. */
  pricing_layout?: QuotePricingLayout
  /** Total cost of the quote. When set, line and section prices are not added, and generated documents omit a price on each scope line. */
  global_mobilisation_fee?: number
  /** Optional single rate used to show calculated per-item surface pricing from selected room m². */
  global_surface_rate_per_m2?: number
  /** Optional reference rate for future contents/disposal m³ handling; not used for estimated volume. */
  global_contents_rate_per_m3?: number
  gst_mode?: QuoteGstMode
  totals: {
    subtotal: number
    gst: number
    total: number
  }
  target_pricing: {
    target_amount?: number
    target_price_note?: string
  }
  validity?: string
  notes?: string
  authorisation?: QuoteAuthorisation
  last_suggested_at?: string
  last_reviewed_at?: string
}

/**
 * A single named, independent quote ("spoke") within a job. The Assessment
 * data is the shared source-of-truth "hub"; each spoke reads from it but owns
 * its own selection, pricing, terms, and totals. A spoke is the durable
 * working quote; generating a document freezes a snapshot of one spoke into
 * the `documents` table.
 *
 * QuoteSpoke is a structural superset of OutcomeQuoteCapture, so anything that
 * reads a capture can read a spoke. The legacy single `outcome_quote_capture`
 * is migrated into a one-element `outcome_quotes` array on first read
 * (see lib/quoteSpokes.ts).
 */
export interface QuoteSpoke extends OutcomeQuoteCapture {
  /** Stable client-generated id; used as the React key and the doc `quote_id`. */
  id: string
  /** Human label shown in the quote selector and the generated document, e.g. "Mould remediation". */
  label: string
  created_at: string
  updated_at: string
}

/** Phase 1 job-scoped blocks for composer / future print wiring; stable string ids. */
export type ContentBlockType = 'prose' | 'key_value' | 'table'

export interface ContentBlock {
  id: string
  type: ContentBlockType
  title?: string
  body?: string
  pairs?: Record<string, string>
  rows?: string[][]
}

export const CONTENT_BLOCKS_VERSION = 1 as const

/*
 * AssessmentData is stored as a single JSON blob in jobs.assessment_data.
 * It is the primary input for Claude document generation — the richer the
 * data here, the better the generated quotes, reports, and SWMS.
 * target_price and target_price_note control how Claude prices quotes:
 * if set, Claude works line items backward from the target rather than
 * calculating from market rates.
 */
export interface AssessmentData {
  areas: Area[]
  contamination_level: number
  biohazard_type: string
  ppe_required: {
    gloves: boolean
    tyvek_suit: boolean
    respirator: boolean
    face_shield: boolean
    boot_covers: boolean
    double_bag: boolean
  }
  special_risks: {
    sharps: boolean
    chemicals: boolean
    structural_damage: boolean
    infectious_disease: boolean
    vermin: boolean
    mold_spores: boolean
  }
  estimated_hours: number
  estimated_waste_litres: number
  access_restrictions: string
  observations: string
  /** Fast Quote mode — staff voice/text brief used to draft a conservative quote with strong caveats. */
  fast_quote?: FastQuoteCapture
  target_price?: number
  target_price_note?: string
  payment_terms?: string
  terms_and_conditions?: string
  custom_fields?: CustomField[]
  /** Confirmed derived risks (Risks sub-tab); merged with Presentation over time */
  risks_hitl?: RisksHitl
  /** Last AI pass over Presentation text/photo metadata (coloured bubbles on Risks) */
  suggested_risks_ai?: SuggestedRisksAi
  /** Strictly from Presentation text/flags only (Identify on Risks); same shape as suggested_risks_ai. */
  identified_risks_ai?: SuggestedRisksAi
  /** Technician-added risk chips; persisted across Identify/Generate. */
  manual_risk_chips?: SuggestedRiskAiItem[]
  /** Selected risk chip ids moved into "Presenting risks" on Assessment > Risks. */
  presenting_risk_ids?: string[]
  /** AI hazard chips from Generate (storage key unchanged). */
  suggested_biohazards_ai?: SuggestedBiohazardsAi
  /** Strictly from Presentation (Identify); same shape as suggested_biohazards_ai. */
  identified_biohazards_ai?: SuggestedBiohazardsAi
  /** Technician-added hazard chips; persisted across Identify/Generate. */
  manual_biohazard_chips?: SuggestedRiskAiItem[]
  /** Selected health-hazard chip ids in "Presenting health hazards" on Assessment → Health Hazards. */
  presenting_biohazard_ids?: string[]
  /** AI-generated recommendation chips (broad brainstorm). */
  suggested_recommendations_ai?: SuggestedRecommendationsAi
  /** AI-identified recommendation chips grounded strictly in Presentation + progress notes. */
  identified_recommendations_ai?: SuggestedRecommendationsAi
  /** Technician-added recommendation chips; persisted across Identify/Generate. */
  manual_recommendation_chips?: RecommendationItem[]
  /** Selected recommendation chip ids promoted to "Presenting recommendations" (HITL-confirmed). */
  presenting_recommendation_ids?: string[]
  /** AI-suggested equipment extracted from job evidence (progress notes, observations, photos). */
  suggested_equipment_ai?: SuggestedEquipmentAi
  /** Catalogue item ids the tech has ticked as "used on this job". */
  used_equipment_catalogue_ids?: string[]
  /** Ad-hoc equipment used on this job but not (yet) in the org catalogue. */
  adhoc_equipment_chips?: AdhocEquipmentItem[]
  /** HITL-confirmed contents inventory (furniture, belongings, appliances…). */
  contents_items?: ContentsItem[]
  /** AI-proposed contents the tech has not yet accepted. */
  suggested_contents_ai?: SuggestedContentsAi
  /** HITL-confirmed structural element assessment (walls, floors, HVAC…). */
  structure_items?: StructureItem[]
  /** AI-proposed structure items the tech has not yet accepted. */
  suggested_structure_ai?: SuggestedStructureAi
  /** HITL-confirmed chemical usage on this job (references org catalogue). */
  used_chemical_catalogue_uses?: JobChemicalUse[]
  /** AI-proposed chemicals the tech has not yet accepted / added. */
  suggested_chemicals_ai?: SuggestedChemicalsAi
  /** Ad-hoc chemicals used on this job but not (yet) in the org catalogue. */
  adhoc_chemical_chips?: AdhocChemicalItem[]
  /** Preparation phase: pre-remediation go / no-go gate (JSON payload). */
  pre_remediation_preflight?: PreRemediationPreflightChecklist
  /**
   * Scope of Work tab — staff-authored capture (feeds doc generation).
   * Legacy `sow_objective` is merged into `objective` on read via mergedSowCapture().
   */
  sow_capture?: SowCapture
  /** @deprecated Use sow_capture.objective; kept for backward compatibility with old rows. */
  sow_objective?: string
  /** Assessment → Document tab — structured narrative for internal use; feeds optional JOB CONTEXT. */
  assessment_document_capture?: AssessmentDocumentCapture
  /** Synced from assessment_document_capture on save (Phase 1). */
  content_blocks?: ContentBlock[]
  content_blocks_version?: number
  /** Execute → Completion Report capture (feeds composed report; use Data Capture, not Reflect → Generate). */
  completion_report_capture?: CompletionReportCapture
  /**
   * Execute-phase narrative silos (recommendations, QC, waste manifest notes).
   * Aggregated into the completion report when staff completion_report_capture fields are left blank.
   */
  per_execute_capture?: PerExecuteCapture
  /** Execute → Contents Disposal Record: one record per dump load (photos + weighbridge). */
  disposal_manifest_capture?: DisposalManifestCapture
  /**
   * @deprecated Legacy single quote. Retained for backward-compatible reads and
   * mirrored to the currently-active spoke on save. New code reads/writes
   * `outcome_quotes` via lib/quoteSpokes.ts.
   */
  outcome_quote_capture?: OutcomeQuoteCapture
  /** Multiple independent named quotes ("spokes") for one job. See QuoteSpoke. */
  outcome_quotes?: QuoteSpoke[]
  /** Post Remediation Evaluations — each anchored 1:1 to a saved quote document.
   *  Hub-and-spoke mirror of outcome_quotes[]. See PostRemediationEvaluation. */
  post_remediation_evaluations?: PostRemediationEvaluation[]
  /** Multi-part PREs (Part A BCQ / Part B CCQ / Part C SACQ). Kept apart from
   *  post_remediation_evaluations so single-quote PRE logic never sees them. */
  pre_multi_part?: PostRemediationEvaluationV2[]
  /** Quotes the job needs, with the reason. Set by the call agent from inbound calls. */
  quotes_required?: QuoteRequired[]
  /** Home → Survey: named areas, each a clockwise walk of its inside walls. */
  house_survey?: {
    areas: {
      id: string
      title: string
      description: string
      start_note: string
      height_m: number | null
      legs: { id: string; turn: 'left' | 'right'; length_m: number | null }[]
      adjustments?: {
        id: string
        length_m: number | null
        width_m: number | null
        area_m2: number | null
        effect: 'exclude' | 'add'
        surface: 'floor' | 'ceiling' | 'walls'
        description: string
      }[]
    }[]
    price_per_m2: number | null
    /** Fixed charges. Null follows the Surface Area Cleaning Quote. */
    labour_days?: number | null
    rate_per_labour_day?: number | null
    mobilisation_fee?: number | null
  }
  /** Contents Clearance Quote — estimated cubic metres and kilometres. Rates and clauses are schema. */
  contents_clearance_quote?: {
    /** Photos chosen from the job's folder, in order. Unset: the photos loaded on this quote. */
    photo_ids?: string[]
    /** contents | hoarding | estate. Printed as the client document title. */
    clearance_kind?: 'contents' | 'contaminated' | 'hoarding' | 'estate'
    estimated_m3: number | null
    /** Cubic metres one person clears in a day. Kept for quotes saved before the labour ceiling. */
    m3_per_labour_day?: number | null
    /** Most person-days the labour charge can reach. */
    maximum_man_days?: number | null
    /** Older captures stored a single kilometre total. New captures use return trips. */
    estimated_km: number | null
    /** Ex GST dollars. */
    rate_per_m3?: number | null
    rate_per_km?: number | null
    rate_per_labour_day?: number | null
    /** Null follows the job site address. */
    job_address?: string | null
    job_lat?: number | null
    job_lng?: number | null
    tip_address?: string | null
    tip_lat?: number | null
    tip_lng?: number | null
    return_trip_km?: number | null
    return_trip_from_maps?: boolean
    return_trips?: number | null
    /** Cubic metres one trip can take. When set, this sets the trip count from the volume. */
    m3_per_trip?: number | null
    /** Return trips that fit in one day. */
    trips_per_day?: number | null
    /** Ex GST dollars per tonne. */
    disposal_rate_per_tonne?: number | null
    estimated_tonnes?: number | null
    /** Ex GST. Attendance and setup. Blank or zero stays off the quote. */
    mobilisation_fee?: number | null
    mobilisation_waived?: boolean
    mobilisation_reason?: string
  }
  /** Surface Area Cleaning Quote — estimated square metres. Rates and clauses are schema. */
  surface_area_cleaning_quote?: {
    /** Photos chosen from the job's folder, in order. Unset: the photos loaded on this quote. */
    photo_ids?: string[]
    /** surface | squalor | estate | custom. Printed as the client document title. */
    cleaning_kind?: 'surface' | 'squalor' | 'estate' | 'custom'
    /** Printed when cleaning_kind is custom. */
    custom_title?: string
    /** Printed after the chosen title. Blank stays off. */
    title_addition?: string
    estimated_m2: number | null
    /** Labour days the client is buying. */
    labour_days?: number | null
    /** Ex GST dollars. */
    rate_per_m2?: number | null
    rate_per_labour_day?: number | null
    /** Null follows the job site address. */
    job_address?: string | null
    /** Ex GST. Attendance and setup. Blank or zero stays off the quote. */
    mobilisation_fee?: number | null
    mobilisation_waived?: boolean
    mobilisation_reason?: string
    /** Rectangular rooms. Length, width, and height estimate the surface area. */
    rooms?: {
      id: string
      name: string
      length_m: number | null
      width_m: number | null
      height_m: number | null
    }[]
    /** When true, ceiling area is left out of the priced square metres and stated on the quote. */
    exclude_ceiling?: boolean
    /** Blank fields stay off the generated quote. */
    presentation?: string
    objective?: string
    scope_of_work?: string
    /** Same hygienist lines as the biohazard quote. Unticked lines stay off the quote. */
    coh_rap?: boolean
    coh_rap_fee?: number | null
    atp_testing?: boolean
    atp_tests?: number | null
    atp_rate?: number | null
    lab_testing?: boolean
    lab_tests?: number | null
    lab_rate?: number | null
    /** Other costs. A blank title stays off the quote. Price is ex GST. */
    other_lines?: {
      id: string
      title: string
      description: string
      price: number | null
    }[]
  }
  /** Biohazard Cleaning Quote. Shape and defaults are in lib/biohazardCleaningQuote.ts. */
  biohazard_cleaning_quote?: Record<string, unknown>
  /** Fast Quote: one fixed price, quoted without a site inspection, from what the client reported. Shape is in lib/instantQuote.ts. */
  instant_quote?: Record<string, unknown>
  /** Biohazard Cleaning Record: measured actuals for the BCQ. Shape is in lib/biohazardCleaningRecord.ts. */
  biohazard_cleaning_record?: Record<string, unknown>
  /** Statement of Accounts. Model 2 bills the records' totals less the deposit; the invoice fields below it are model 1. */
  statement_of_accounts?: {
    model_version?: number
    invoice_number?: string
    invoice_url?: string
    invoice2_number?: string
    invoice2_url?: string
    credit_note_number?: string
    /** Drafts raised in Xero from the statement, and their last known Xero status. */
    xero_invoice2_id?: string
    xero_invoice2_status?: string
    xero_credit_note_id?: string
    xero_credit_note_status?: string
    deposit_taken: boolean
    deposit_amount: number | null
    deposit_includes_gst: boolean
    original_invoice_number?: string
    original_invoice_url?: string
    new_invoice_number?: string
    new_invoice_url?: string
    invoice1_adjusted_amount?: number | null
    invoice1_adjusted_includes_gst?: boolean
    /** Typed invoice 1. The quote document is not the source of this amount. */
    invoice1_amount?: number | null
    /** Typed contents invoice. The disposal record is not the source of this amount. */
    invoice2_amount?: number | null
    invoice1_callout?: number | null
    invoice1_contents?: number | null
    invoice1_cleaning?: number | null
    /** Square metres by survey area. Null follows the saved survey. An empty list prints nothing. */
    survey_areas?: { label: string; sqm: number | null; total?: number | null }[] | null
    invoice2_m3?: number | null
    invoice2_skips?: number | null
    invoice2_trailers?: number | null
    invoice2_utes?: number | null
    invoice2_tip_receipts?: number | null
    /** Typed as a positive amount. Taken off invoice 2. */
    invoice2_prepaid?: number | null
    /** Signed dollars applied to the last invoice balance. Negative reduces it. */
    manual_adjustment?: number | null
    manual_adjustment_reason?: string
    /** When true, every typed amount on the statement includes GST. */
    charges_gst?: boolean
    deposit_date?: string
    /** Required when invoice 1 has been adjusted. Printed on the statement. */
    adjustment_reason?: string
    /** Quotes left off the statement, with their records. */
    ignored_quotes?: ('surface' | 'contents' | 'biohazard')[]
    /** Where Surface cleaning comes from: the House Survey ('survey', default) or the SACQ directly ('sacq'). */
    surface_source?: 'survey' | 'sacq'
    /** Where Contents removal comes from: the Contents Disposal Record ('cdr', default) or the CCQ directly ('ccq'). */
    contents_source?: 'cdr' | 'ccq'
    /** Invoice 1 (the estimate) was paid in full up front. */
    invoice1_paid_in_full?: boolean
    /** The approved credit note has been applied against invoice 1 (and invoice 2) in Xero. */
    credit_note_applied?: boolean
  }
  /**
   * Company Letterhead. Staff write the letter and attach images.
   * Shape is in lib/companyLetterhead.ts.
   */
  company_letterhead?: {
    body_html?: string
    images?: { id?: string; url?: string; caption?: string }[]
  }
  /** Payment Overdue reminder. Amounts stay on the statement. */
  payment_overdue?: {
    letter_date?: string
    payer_name?: string
    payer_address?: string
    payer_abn?: string
    guarantor_name?: string
    guarantor_address?: string
    guarantee_reference?: string
    invoice1_late?: boolean
    invoice1_submitted?: string
    invoice1_due?: string
    invoice2_late?: boolean
    invoice2_submitted?: string
    invoice2_due?: string
  }
  /** Job-scoped pathogen / pathophysiology PDF reference library. Used as
   *  grounded biology source by the Assessment Document AI suggester. */
  pathogens_capture?: PathogensCapture
}

/** A single pathogen / pathophysiology reference PDF attached to a job, plus the
 *  AI-extracted plain text used to ground the Assessment Document suggester.
 *  Storage is in the `company-assets` bucket under `pathogens/<jobId>/<id>.pdf`. */
export interface PathogenReferenceFile {
  /** Stable client-side id (Date.now + random). */
  id: string
  /** Original filename uploaded by staff (display only). */
  file_name: string
  file_size: number
  /** Public URL to the PDF in Supabase storage. */
  file_url: string
  /** Supabase storage path (used to delete the underlying object). */
  storage_path: string
  /** Optional staff-supplied label, e.g. "Bloodborne pathogens reference" or "Hep B & C overview". */
  label?: string
  /** AI-extracted plain text — disease/pathogen reference content from the PDF. */
  extracted_text?: string
  /** Status of the extraction step. `pending` means the PDF is uploaded but
   *  extraction hasn't completed; `error` means Claude failed (extracted_text
   *  may still be present from a prior pass). */
  extraction_status: 'pending' | 'ready' | 'error'
  /** Human-readable error message from the last failed extraction, if any. */
  extraction_error?: string
  uploaded_at: string
  extracted_at?: string
}

export interface PathogensCapture {
  files: PathogenReferenceFile[]
  /** Optional free-text note staff can add alongside the references (e.g.
   *  "Treat as primary source for transmission routes"). Also fed to the AI. */
  notes?: string
  updated_at: string
}

/* Secondary phone numbers on a job (beyond the primary client_phone).
   Stored as client_phones JSON array in the jobs table. */
export interface PhoneEntry {
  label: string   // "Mobile", "Landline", "Work", "Other"
  number: string
}

/** Trading name used on this job's client-facing documents (same ABN). The brands are listed in lib/tradingNames.ts. */
export type JobTradingName = TradingNameId

export interface Job {
  id: string
  /** 4-digit dispatch / photo capture code (e.g. "4821"), generated when the job is created. */
  job_code?: string | null
  /** Present when job payload is scoped to an org (API validation). */
  org_id?: string
  status: JobStatus
  urgency: JobUrgency
  job_type: JobType
  client_name: string
  /** Company or legal account name when the person in client_name is a representative. */
  client_organization_name?: string
  /** Title / role of the primary contact (e.g. property manager). */
  client_contact_role?: string
  /** Relationship to the site or incident (e.g. tenant, family member, insurer rep). */
  client_contact_relationship?: string
  /** Insurer claim or reference number if applicable. */
  insurance_claim_ref?: string
  /**
   * Operating trading name for composed documents on this job.
   * Null until chosen via the trading-name prompt.
   */
  trading_name?: JobTradingName | null
  client_phone: string
  client_phones: PhoneEntry[]   // additional numbers beyond primary
  client_email: string
  site_address: string
  /** Google Places ID for the verified site address (when chosen via autocomplete). */
  site_place_id?: string
  /** Site latitude in decimal degrees (WGS-84) when geocoded. */
  site_lat?: number | null
  /** Site longitude in decimal degrees (WGS-84) when geocoded. */
  site_lng?: number | null
  /** On-site contact name, captured when different from the primary caller. */
  site_contact_name?: string
  /** On-site contact phone (E.164 where known). */
  site_contact_phone?: string
  /** Free-text parking / keys / pets / discretion notes captured at Initial Contact. */
  access_notes?: string
  /** Neutral one-to-three sentence description of the job. Written by the call agent, editable by staff. */
  job_description?: string
  notes: string
  assessment_data: AssessmentData | null
  scheduled_at: string | null
  schedule_note: string | null
  created_at: string
  updated_at: string
  /** Soft-archive: hidden from default job lists; data retained for reporting. */
  archived_at?: string | null
  archived_by_user_id?: string | null
  /** Pilot inbound email — set for JOB_INBOUND_EMAIL_ORG_SLUGS orgs only. */
  inbound_email_token?: string | null
  /** Populated by GET /api/jobs/[id] when pilot org; not a DB column. */
  inbound_email_address?: string | null
  /** Commercial trade account this job belongs to. NULL for one-off clients.
   *  Set by staff on the job file; drives accounts-portal visibility. */
  client_account_id?: string | null
}

export interface Photo {
  id: string
  job_id: string
  file_url: string
  caption: string
  area_ref: string
  category: PhotoCategory
  /** Capture workflow marker to separate assessment vs progress evidence. */
  capture_phase?: PhotoCapturePhase
  /** When false, omitted from composed quote/SOW/report/PDF outputs (default true). */
  include_in_composed_reports?: boolean
  uploaded_at: string
  uploaded_by_name?: string | null
  taken_at?: string | null
  location_lat?: number | null
  location_lng?: number | null
  location_label?: string | null
  /** Disposal record load: null is not a disposal photo, 0 is not yet sorted, 1+ is the load. */
  cdr_load?: number | null
  /** What a disposal photo shows. */
  cdr_role?: CdrRole | null
  /** What was read from the image. Staff confirm it on the record. */
  cdr_read?: CdrPhotoRead | null
}

/** What a disposal photo shows: the container being loaded, the drop-off, or the docket. */
export type CdrRole = 'load' | 'dropoff' | 'docket'

/** What was read from one disposal photo. Every value is a suggestion until staff verify the load. */
export interface CdrPhotoRead {
  role: CdrRole | 'other'
  container: DisposalVehicleTypeId
  contents_type: DisposalContentsTypeId
  description: string
  /** Docket only. */
  weight_kg: number | null
  /** Docket only: what the tip or skip company charged, GST inclusive. */
  fee: number | null
  /** Docket only: the facility or skip company named on it. */
  facility: string
  read_at: string
}

export interface QuoteRequired {
  type: 'biohazard_cleaning_quote' | 'contents_clearance_quote' | 'surface_area_cleaning_quote'
  reason: string
  /** Words from the call that support it. */
  evidence: string
  source: 'call'
  call_id: string
  added_at: string
}

/** Job-scoped progress notes (DB table `progress_notes`). */
export interface ProgressNote {
  id: string
  org_id: string
  job_id: string
  room: string
  body: string
  created_at: string
  updated_at: string
  created_by_user_id: string
  updated_by_user_id: string
  created_by_first_name: string
  updated_by_first_name: string
  archived_at: string | null
  archived_by_user_id: string | null
  archived_by_first_name: string | null
  deleted_at: string | null
  deleted_by_user_id: string | null
  deleted_by_first_name: string | null
}

/** Room-level notes in Progress Photos (during/after narrative). */
export interface ProgressRoomNote {
  id: string
  org_id: string
  job_id: string
  room_name: string
  note: string
  created_at: string
  updated_at: string
  created_by_user_id: string
  updated_by_user_id: string
  created_by_first_name: string
  updated_by_first_name: string
}

/** One AI/manual line item row grouped by room for quote drafting. */
export interface QuoteLineItemRow {
  id: string
  run_id: string
  org_id: string
  job_id: string
  room_name: string
  description: string
  qty: number
  unit: string
  rate: number
  total: number
  sort_order: number
  source: 'ai' | 'manual'
  created_at: string
  updated_at: string
  created_by_user_id: string
  updated_by_user_id: string
  deleted_at: string | null
}

/** Suggestion run snapshot; one active run per job. */
export interface QuoteLineItemRun {
  id: string
  org_id: string
  job_id: string
  target_amount: number | null
  target_price_note: string
  /** Preferred GST handling. Falls back to add_gst_to_total for older runs. */
  gst_mode?: QuoteGstMode | null
  /** @deprecated Use gst_mode. True maps to gst_mode='exclusive'. */
  add_gst_to_total?: boolean
  is_active: boolean
  source_hash?: string | null
  source_schema_version?: number
  generated_at?: string | null
  generated_by_user_id?: string | null
  created_at: string
  created_by_user_id: string
}

export interface Document {
  id: string
  job_id: string
  type: DocType
  content: Record<string, unknown>
  file_url: string | null
  created_at: string
  /** Set when staff release this document to the commercial accounts portal.
   *  NULL means internal-only — the portal never lists unreleased documents. */
  released_to_portal_at?: string | null
  released_by_user_id?: string | null
}

/** Ordered saved documents → one composed print (/api/print/bundle/[id]). */
export interface DocumentBundle {
  id: string
  job_id: string
  org_id: string | null
  title: string
  part_document_ids: string[]
  created_at: string
  updated_at: string
}

/* Per-org company branding and settings. One row per org in company_profile.
   document_rules: 'general' + per DocType prose keys; optional [type]_pdf URLs;
   optional [type]_template_json (string of JSON) for structured template hints. */
export interface CompanyProfile {
  id: string
  name: string
  abn: string
  phone: string
  email: string
  address: string
  licence: string
  tagline: string
  logo_url: string | null
  subdomain: string | null
  custom_domain: string | null
  updated_at: string
  document_rules?: Record<string, string>  // general + per-type rules (biohazards.md)
  /** Org-level equipment catalogue feeding the Assessment → Equipment checklist. */
  equipment_catalogue?: EquipmentCatalogueItem[]
  /** Org-level chemicals catalogue feeding the Assessment → Chemicals checklist. */
  chemicals_catalogue?: ChemicalCatalogueItem[]
  /** Contents Clearance Quote clauses reused on every job. Lists are one item per line. */
  contents_clearance_standards?: {
    inclusions: string
    exclusions: string
    assumptions: string
    payment_terms: string
    engagement_agreement: string
  } | null
  /** Authorisation to Proceed wording reused on future Quote/Estimate documents. */
  quote_authorisation_statement?: string | null
  /** Payment terms and Quote validity reused on future Quote/Estimate documents. */
  quote_payment_terms?: string | null
  quote_validity?: string | null
  /** Surface Area Cleaning Quote clauses reused on every job. Lists are one item per line. */
  surface_area_cleaning_standards?: {
    inclusions: string
    exclusions: string
    assumptions: string
    payment_terms: string
    engagement_agreement: string
  } | null
  /** Biohazard Cleaning Quote template. Each job takes a copy; staff save a job's clause back here. */
  biohazard_cleaning_standards?: {
    scope_of_work: string
    inclusions: string
    exclusions: string
    assumptions: string
    payment_terms: string
    engagement_agreement: string
  } | null
}

// ── Line items (Quote, Engagement Agreement) ──────────────────────────────────

export interface LineItem {
  description: string
  qty: number
  unit: string
  rate: number
  total: number
}

// ── SWMS / JSA step ───────────────────────────────────────────────────────────

export interface WorkStep {
  step: string          // task description
  hazards: string       // identified hazards
  risk_before: string   // risk rating before controls (H/M/L)
  controls: string      // control measures
  risk_after: string    // residual risk rating
  responsible: string   // person responsible
}

// ── Risk row (Risk Assessment) ────────────────────────────────────────────────

export interface RiskRow {
  hazard: string
  likelihood: string    // H/M/L
  consequence: string   // H/M/L
  risk_rating: string   // H/M/L
  controls: string
  residual_risk: string // H/M/L
}

// ── Waste item ────────────────────────────────────────────────────────────────

export interface WasteItem {
  description: string
  quantity: string
  unit: string
  disposal_method: string
  facility: string
}

// ── Document content types ────────────────────────────────────────────────────

export interface QuoteContent {
  title: string
  /** Photos chosen for this quote, in order. Unset: the job's "Quote photos". */
  photo_ids?: string[]
  reference: string
  /** When this quote document was composed from a named spoke, its id. Presence
   *  marks the saved document as a frozen snapshot — the print/viewer paths skip
   *  the live capture re-merge so the sent quote never changes. */
  quote_id?: string
  /** Human label of the source spoke, surfaced on the document for distinction. */
  quote_label?: string
  /** True when the rendered pricing contains an estimate-flagged volume
   *  section (or otherwise variable pricing that's reconciled at completion).
   *  Drives doc title ("Estimate"), reference prefix ("EST-…"), and the
   *  explanatory subtitle/info-bar near the top of the printed/PDF doc.
   *  Computed at compose time from `volume_pricing.is_estimate` + layout. */
  is_estimate?: boolean
  intro: string
  line_items: LineItem[]
  /** Outcome-based quote rows (preferred render path when present). */
  outcome_rows?: OutcomeQuoteRow[]
  /** Section-level observed/reported contents for Section 1. */
  outcomes_section_terms?: SectionTerms
  /** Per-room pricing rows (dimensions × $/m²). Rendered as a dedicated table. */
  area_pricing?: AreaPricingRow[]
  /** Section-level Inclusions / Exclusions / Assumptions for Section 3. */
  area_pricing_terms?: SectionTerms
  /** Lump-sum Section 3 total when per-surface lines are empty or not used. */
  area_pricing_section_total?: number
  /** Section 2 — Contents Removal volume pricing block. */
  volume_pricing?: VolumePricingBlock
  /** Lump-sum Section 2 total when per-m³ lines are empty or not used. */
  volume_pricing_section_total?: number
  /** Whether disposal fees are pass-through or bundled into Section 2 fixed pricing. */
  volume_disposal_fee_mode?: VolumeDisposalFeeMode
  /** Disposal fee rate per tonne (reimbursement rate or reference when included). */
  volume_disposal_fee_per_tonne?: number
  /** Section-level Inclusions / Exclusions / Assumptions for Section 2. */
  volume_pricing_terms?: SectionTerms
  /** Section 4 — printed heading. */
  custom_section_title?: string
  /** Section 4 — value-based scope lines. */
  custom_section_rows?: CustomPricingRow[]
  /** Section 4 — lump-sum total. */
  custom_section_total?: number
  /** Section-level terms for Section 4. */
  custom_section_terms?: SectionTerms
  /** Toggle state echoed onto the rendered content so the print path knows
   *  which sections to suppress even if their data is non-empty. */
  pricing_layout?: QuotePricingLayout
  /** Total cost of the quote. When set, line and section prices are not added, and generated documents omit a price on each scope line. */
  global_mobilisation_fee?: number
  /** Optional single rate used to show calculated per-item surface pricing from selected room m². */
  global_surface_rate_per_m2?: number
  /** Optional reference rate for future contents/disposal m³ handling; not used for estimated volume. */
  global_contents_rate_per_m3?: number
  /** Auto-derived from `area_pricing[].surfaces` where `included = false`.
   *  Each entry is a "Surface — Room" string ready to render under
   *  "Excluded from this quote". Computed by `collectExcludedSurfaces`; not
   *  user-edited directly. */
  auto_excluded_surfaces?: string[]
  /** Controls quote output layout preference when merging live quote capture content. */
  outcome_mode?: 'outcomes' | 'line_items'
  /** Controls whether GST is not applied, included in prices, or added on top. */
  gst_mode?: QuoteGstMode
  subtotal: number
  gst: number
  total: number
  notes: string
  payment_terms: string
  validity: string
  include_photos?: boolean
  /** Start-work authorisation block (from outcome_quote_capture.authorisation). */
  authorisation?: {
    access_details: string
    special_conditions: string
    liability_statement: string
    acceptance_statement: string
  }
  /** Staff / internal completion line; client signing is via PandaDoc, not in-app */
  completed_by?: string
}

/** Formal assessment document stored in `documents` (composer + print); aligns with AssessmentDocumentCapture narrative fields. */
export interface AssessmentDocumentContent {
  title: string
  reference: string
  site_summary: string
  hazards_overview: string
  risks_overview: string
  control_measures: string
  recommendations: string
  limitations: string
  completed_by?: string
  /** Optional disease-reference table; carried through from capture. */
  pathophysiology_table?: PathophysiologyRow[]
  /** Composer toggle: when true the printed Assessment Document renders site
   *  photos grouped by room, each prefixed with that room's effective
   *  dimensions. Opt-in (defaults to false / off) so existing docs aren't
   *  retroactively rewritten. */
  include_photos?: boolean
}

export interface SOWContent {
  title: string
  reference: string
  executive_summary: string
  scope: string
  methodology: string
  safety_protocols: string
  waste_disposal: string
  timeline: string
  exclusions: string
  disclaimer: string
  include_photos?: boolean
  /** Name or role for internal completion line; client signing via PandaDoc */
  completed_by?: string
  /** @deprecated Ignored in print — retained for legacy saved JSON */
  acceptance?: string
  /** Optional print meta — filled by compose from job when available */
  meta_site_address?: string
  meta_area_label?: string
  meta_priority?: string
}

export interface SWMSContent {
  title: string
  reference: string
  project_details: string
  steps: WorkStep[]
  ppe_required: string
  emergency_procedures: string
  legislation_references: string
  declarations: string
  completed_by?: string
}

export interface AuthorityToProceedContent {
  title: string
  reference: string
  scope_summary: string
  access_details: string
  special_conditions: string
  liability_acknowledgment: string
  payment_authorisation: string
  completed_by?: string
  /** @deprecated Legacy */
  acceptance?: string
}

export interface EngagementAgreementContent {
  title: string
  reference: string
  parties: string
  services_description: string
  fees_and_payment: string
  liability_limitations: string
  confidentiality: string
  dispute_resolution: string
  termination: string
  governing_law: string
  completed_by?: string
  /** @deprecated Legacy */
  acceptance?: string
}

/** Execute-phase silo text; completion report assembly prefers this when staff fields are empty. */
export interface PerExecuteCapture {
  recommendations: string
  quality_checks: string
  waste_manifest_notes: string
}

export type DisposalContentsTypeId =
  | 'clinical'
  | 'asbestos'
  | 'mixed_cd'
  | 'general'
  | 'sharps'
  | 'other'
  | ''

export type DisposalVehicleTypeId = 'trailer' | 'ute' | 'skip' | 'other' | ''

export interface DisposalPhotoRef {
  id: string
  url: string
  note: string
  /** When false, omitted from the composed CDR. Missing means include. */
  include_in_compose?: boolean
}

/** One vehicle on a dump trip (trailer, ute, skip, …). */
export interface DisposalVehicle {
  id: string
  type: DisposalVehicleTypeId
  size: string
  length_m: number | null
  width_m: number | null
  height_m: number | null
  contents_type: DisposalContentsTypeId
  contents_other: string
  contents_description: string
  photo_skipped: boolean
  photo_id: string | null
  photo_url: string | null
  photo_note: string
  /** When false, the main vehicle photo is omitted from the composed CDR. Missing means include. */
  photo_include_in_compose?: boolean
  extra_photos: DisposalPhotoRef[]
  /** Skip-hire price. Independent of weighbridge / dump fee on the load. */
  skip_cost: number | null
  /** Square metres of waste in this vehicle. Null follows its volume until edited. */
  waste_sqm: number | null
  /** Price for this vehicle. Null follows its square metres × the shared rate until edited. */
  waste_price: number | null
}

/** One stop on a load's timeline: its photos, when, where, and what happened. */
export interface DisposalLoadEvent {
  id: string
  role: CdrRole
  /** Local date and time, YYYY-MM-DDTHH:mm. Blank when the photos carry no time. */
  at: string
  place: string
  lat: number | null
  lng: number | null
  description: string
  photos: DisposalPhotoRef[]
  /** When false, the event is left off the composed CDR. Missing means show. */
  show_to_client?: boolean
  /** The description was drafted from the photo and has not been checked. */
  suggested?: boolean
}

/** One dump run from site to facility (shared docket / fee). */
export interface DisposalLoad {
  id: string
  vehicles: DisposalVehicle[]
  /** The photo load number this load was built from. */
  cdr_number?: number | null
  /** Timeline built from tagged photos. The photo and date fields below mirror it. */
  events?: DisposalLoadEvent[]
  /** When staff checked this load against its photos. */
  verified_at?: string | null
  /** Fields filled from a photo and not yet checked. */
  suggested?: string[]
  /** The confirmed receipt this load's tip fee and weight come from (lib/jobReceipts). */
  receipt_id?: string | null
  /** @deprecated Flattened onto vehicles[0] for older saved JSON. */
  trailer_skipped: boolean
  /** @deprecated Flattened onto vehicles[0] for older saved JSON. */
  trailer_photo_id: string | null
  /** @deprecated Flattened onto vehicles[0] for older saved JSON. */
  trailer_photo_url: string | null
  /** @deprecated Flattened onto vehicles[0] for older saved JSON. */
  size: string
  /** @deprecated Flattened onto vehicles[0] for older saved JSON. */
  contents_type: DisposalContentsTypeId
  /** @deprecated Flattened onto vehicles[0] for older saved JSON. */
  contents_other: string
  /** @deprecated Flattened onto vehicles[0] for older saved JSON. */
  contents_description: string
  date: string
  location: string
  location_lat: number | null
  location_lng: number | null
  date_from_photo: boolean
  location_from_photo: boolean
  date_from_device: boolean
  docket_skipped: boolean
  docket_photo_id: string | null
  docket_photo_url: string | null
  docket_photo_note: string
  /** Original skip-company PDF when the docket was uploaded as a PDF. */
  docket_pdf_url?: string | null
  /** When false, the docket photo is omitted from the composed CDR. Missing means include. */
  docket_include_in_compose?: boolean
  docket_lost: boolean
  recycling: boolean
  recycling_type: string
  dump_date: string
  dump_time: string
  dump_datetime_from_photo: boolean
  dump_datetime_from_device: boolean
  dump_location: string
  dump_lat: number | null
  dump_lng: number | null
  dump_location_from_photo: boolean
  dump_location_from_device: boolean
  weight_kg: number | null
  /** Square metres of waste on this load. Null follows the load volume until edited. */
  waste_sqm: number | null
  /** Price for this load. Null follows square metres × the shared rate until edited. */
  waste_price: number | null
  dump_fee: number | null
  /** Billed total (out + return). */
  distance_km: number | null
  distance_out_km: number | null
  distance_return_km: number | null
  distance_from_geo: boolean
  facility: string
  notes: string
  facility_photos: DisposalPhotoRef[]
}

/**
 * Trailer, dimensions, origin, tip, and kilometres shared by this disposal record.
 * Copied onto each load. A load keeps a value once that load is edited away from it.
 * Photos, weight, and price are not shared.
 */
export interface DisposalTripDefaults {
  vehicle_type: DisposalVehicleTypeId
  size: string
  length_m: number | null
  width_m: number | null
  height_m: number | null
  location: string
  location_lat: number | null
  location_lng: number | null
  facility: string
  dump_lat: number | null
  dump_lng: number | null
  distance_km: number | null
  distance_out_km: number | null
  distance_return_km: number | null
  distance_from_geo: boolean
}

/** The usual size of one kind of container on this record. */
export interface DisposalContainerPreset {
  size: string
  length_m: number | null
  width_m: number | null
  height_m: number | null
}

export interface DisposalManifestCapture {
  defaults: DisposalTripDefaults
  loads: DisposalLoad[]
  /** Usual dimensions per container type. A new load of that type starts from them. */
  containers?: Partial<Record<Exclude<DisposalVehicleTypeId, ''>, DisposalContainerPreset>>
  /** Dollars charged per cubic metre of waste. Null until entered. */
  cost_per_m3: number | null
  /** Cubic metres the client has already paid for. */
  prepaid_m3: number | null
  /** Fixed charges. Null follows the Contents Clearance Quote. */
  labour_days?: number | null
  rate_per_labour_day?: number | null
  /** Call-out fee, ex GST. */
  mobilisation_fee?: number | null
  /** Dollars per kilometre, ex GST. Null follows the Contents Clearance Quote. */
  rate_per_km?: number | null
}

export interface DisposalManifestTotals {
  load_count: number
  volume_m3: number
  weight_kg: number
  distance_km: number
  dump_fees: number
  skip_fees: number
  volume_recorded: number
  weight_recorded: number
  distance_recorded: number
  fees_recorded: number
  skip_fees_recorded: number
}

export interface WasteDisposalManifestVehicleSnapshot {
  type: string
  size: string
  contents: string
  contents_description?: string
  length_m: number | null
  width_m: number | null
  height_m: number | null
  volume_m3: number | null
  photo_url: string | null
  photo_note?: string
  extra_photo_urls?: string[]
  extra_photos?: { url: string; note?: string }[]
  skip_cost?: number | null
}

export interface WasteDisposalManifestLoadSnapshot {
  load_number: number
  size: string
  contents: string
  contents_description?: string
  vehicles?: WasteDisposalManifestVehicleSnapshot[]
  date: string
  dump_date?: string
  dump_time?: string
  location: string
  facility: string
  weight_kg: number | null
  dump_fee: number | null
  skip_cost?: number | null
  /** GST-inclusive mix for this load. Prefer cost_ex / cost_inc. */
  cost?: number | null
  cost_ex?: number | null
  cost_inc?: number | null
  skip_ex?: number | null
  skip_inc?: number | null
  trailer_ex?: number | null
  trailer_inc?: number | null
  ute_ex?: number | null
  ute_inc?: number | null
  other_ex?: number | null
  other_inc?: number | null
  dump_ex?: number | null
  dump_inc?: number | null
  distance_km: number | null
  distance_out_km?: number | null
  distance_return_km?: number | null
  volume_m3?: number | null
  trailer_photo_url: string | null
  docket_photo_url: string | null
  docket_photo_note?: string
  docket_pdf_url?: string | null
  facility_photo_urls?: string[]
  facility_photos?: { url: string; note?: string }[]
  docket_unavailable?: boolean
  docket_lost?: boolean
  recycling?: boolean
  recycling_type?: string
  /** Timeline of this load, in time order. When present the load prints as a timeline. */
  events?: { when: string; place: string; title: string; description: string; photos: { url: string; note?: string }[]; docket?: boolean }[]
}

/** Completion Report field capture — aligns with ReportContent narrative sections. */
export interface CompletionReportCapture {
  executive_summary: string
  site_conditions: string
  works_carried_out: string
  methodology: string
  products_used: string
  waste_disposal: string
  photo_record: string
  outcome: string
  technician_signoff: string
}

export interface ReportContent {
  title: string
  reference: string
  executive_summary: string
  site_conditions: string
  works_carried_out: string
  methodology: string
  products_used: string
  waste_disposal: string
  photo_record: string
  outcome: string
  technician_signoff: string
  include_photos?: boolean
  completed_by?: string
}

/* ── Post Remediation Evaluation (PRE) ────────────────────────────────────────
 *
 * The PRE is the redesigned completion report. It is anchored to exactly one
 * saved quote/estimate document (`source_quote_document_id`) which acts as the
 * immutable source of truth for "what we agreed to do". The PRE records what was
 * actually done against that scope, plus added works, per-room evidence, and
 * narrative — deliberately NON-FINANCIAL (no totals, no variance dollars). The
 * money story stays on the accepted estimate / invoice.
 *
 * Storage compatibility: PRE documents are saved with DocType `report`; only the
 * user-facing labels/title/reference prefix change ('Completion Report' → 'Post
 * Remediation Evaluation', 'RPT-' → 'PRE-'). This avoids a DocType migration.
 */

/** Per-line overlay on the PRE. Either an overlay on a source-quote line
 *  (`from_quote`) or a brand-new line added during/after the works (`added`). */
export type PreScopeLine =
  | {
      kind: 'from_quote'
      /** Stable id of the source quote row this overlays (OutcomeQuoteRow.id,
       *  AreaPricingRow.area_name, or a volume row id). */
      source_line_id: string
      /** Optional qualitative quantity (e.g. "removed 7 m³"); NOT a price. */
      actual_qty?: number
      /** Unit mirroring the source line when an actual_qty is recorded. */
      actual_unit?: string
      /** The heart of the card — rich HTML (TipTap), same editor as Payment Terms. */
      note_rich_html?: string
      /** Refs into job photos (Photo.id) attached as evidence for this line. */
      photo_ids?: string[]
    }
  | {
      kind: 'added'
      title: string
      description_rich_html?: string
      qty?: number
      unit?: string
      note_rich_html?: string
      photo_ids?: string[]
    }

/** Per-area narrative + photo evidence, separate from the per-line scope cards. */
export interface PreAreaNote {
  /** Matches an AssessmentData.areas[].name. */
  area_name: string
  intro_rich_html?: string
  photo_captions?: { photo_id: string; caption?: string }[]
}

/** Works Undertaken row (Completion Report §03). */
export interface PreWorksRow {
  stage_name: string
  description: string
}

/** Products & Equipment row (Completion Report §05). */
export interface PreProductRow {
  item_name: string
  usage_note: string
}

/** Waste Management & Disposal block (Completion Report §06). */
export interface PreWasteBlock {
  waste_type?: string
  volume?: string
  containment?: string
  disposal?: string
}

/** Durable PRE capture stored on the job (hub-and-spoke mirror of outcome_quotes[]).
 *  At most one PRE per source quote document; source is immutable after first save. */
export interface PostRemediationEvaluation {
  /** Stable client-generated id; React key and the doc anchor. */
  id: string
  /** Strict 1:1 to a saved quote document; immutable after first save. Empty
   *  string = standalone PRE with no linked quote (at most one per job). */
  source_quote_document_id: string
  /** Snapshot of the source label/ref so the PRE keeps a stable header even if
   *  the quote spoke is later renamed or deleted. */
  source_quote_label?: string
  source_quote_reference?: string
  /** Technician steer for Generate: first-hand account of what happened against
   *  the quoted scope (followed as agreed, complexities, variations,
   *  recommendations). Authoritative context for drafting; not rendered. */
  generation_brief?: string

  // ── Completion report (v2) — HITL-editable sections, AI-drafted ──────────────
  /** On-site attendance, e.g. "2.5 days on site". Manual. */
  attendance?: string
  /** 01 Executive Summary — prose. */
  executive_summary?: string
  /** 02 Site Conditions on Attendance — bullets. */
  site_conditions?: string[]
  /** 03 Works Undertaken — staged rows. */
  works_rows?: PreWorksRow[]
  /** 04 Remediation Methodology — prose (incl. explicit out-of-scope). */
  methodology?: string
  /** 05 Products & Equipment Used — rows. */
  products_rows?: PreProductRow[]
  /** 06 Waste Management & Disposal — key/value. */
  waste?: PreWasteBlock
  /** 07 Outcome & Verification — prose. */
  outcome_verification?: string
  /** 08 Recommendations — bullets (issue + impact + who must address). */
  recommendations?: string[]
  /** 09 Compliance — prose. */
  compliance?: string
  /** Limitations & Scope Notice — prose. */
  limitations?: string

  /** Top-of-doc prose. Rich HTML (TipTap). LEGACY (pre-v2 scope-line reports). */
  opening_rich_html?: string
  /** Per-line overlays — pre-seeded from the source quote's rows. */
  scope_lines: PreScopeLine[]
  /** Per-area narrative + photo evidence. */
  area_notes?: PreAreaNote[]
  /** Bottom-of-doc prose. Outcome statement, sign-off context. */
  closing_rich_html?: string
  /** Free-text sign-off line (technician name, date, etc.). */
  technician_signoff?: string
  /** When true, the printed report is watermarked as an unsigned copy. Use while the invoice is unpaid. */
  unsigned_copy?: boolean
  /** Manual order of report images. Absent means upload order, oldest first. */
  report_image_ids?: string[]
  /** True once staff chose the images: report_image_ids is then exactly the images. Unset: it only orders the progress photos. */
  report_images_chosen?: boolean
  created_at: string
  updated_at: string
  last_suggested_at?: string
}

/** Multi-part PRE part key: a = Biohazard Cleaning, b = Contents Clearance, c = Surface Area Cleaning. */
export type PrePartKey = 'a' | 'b' | 'c'

/** One section of a multi-part PRE. Its facts come from the job's records, never quotes. */
export interface PrePart {
  enabled: boolean
  /** Part A on a fixed-price BCQ only (no Biohazard Cleaning Record): the BCQ it drafts from. Never printed. */
  source_quote_document_id?: string
  source_quote_label?: string
  source_quote_reference?: string
  /** Technician note for this part; steers Regenerate, not printed. */
  generation_brief?: string
  works_rows?: PreWorksRow[]
  methodology?: string
  products_rows?: PreProductRow[]
  waste?: PreWasteBlock
  outcome_verification?: string
}

/** A label and value read from a record (House Survey, CDR, Biohazard Cleaning Record). */
export interface PreRecordRow {
  label: string
  value: string
}

/** Multi-part PRE: shared whole-job sections plus Part A/B/C. Saved as DocType `report`. */
export interface PostRemediationEvaluationV2 {
  id: string
  /** Whole-job technician note; steers Regenerate, not printed. */
  generation_brief?: string
  attendance?: string
  executive_summary?: string
  site_conditions?: string[]
  parts: Record<PrePartKey, PrePart>
  recommendations?: string[]
  compliance?: string
  limitations?: string
  technician_signoff?: string
  unsigned_copy?: boolean
  report_image_ids?: string[]
  /** True once staff chose the images: report_image_ids is then exactly the images. Unset: it only orders the progress photos. */
  report_images_chosen?: boolean
  /** Job photos printed under Before Remediation, in order. With after_photo_ids, replaces the image appendix. */
  before_photo_ids?: string[]
  /** Job photos printed under After Remediation, in order. */
  after_photo_ids?: string[]
  created_at: string
  updated_at: string
}

/** A multi-part PRE part frozen for printing. Numbered by position when printed. */
export interface PrePartResolved {
  key: PrePartKey
  title: string
  /** Rooms or zones and their measured m², tests done. Printed under Works Undertaken. */
  measured_rows?: PreRecordRow[]
  /** Volume removed, loads and disposal facility from the CDR. Printed under Waste Management. */
  waste_rows?: PreRecordRow[]
  works_rows?: PreWorksRow[]
  methodology?: string
  products_rows?: PreProductRow[]
  waste?: PreWasteBlock
  outcome_verification?: string
}

/** Frozen doc content for a PRE (composed at generate time). Scope lines carry a
 *  baked-in snapshot of their quoted text context so the rendered doc never
 *  depends on the source quote staying alive. Photos are referenced by id and
 *  resolved by each renderer against the job's photo set (same as legacy
 *  reports), so file urls / data urls are never baked into content. */
export interface PostRemediationEvaluationContent {
  title: string
  reference: string
  /** Anchor link back to the source quote document. */
  source_quote_document_id: string
  source_quote_label?: string
  source_quote_reference?: string
  /** When 'completion_v2', renderers use the 9-section completion-report layout
   *  below; 'parts_v1' is the multi-part layout (shared sections + `parts`);
   *  otherwise they fall back to the legacy scope-line layout. */
  report_format?: 'completion_v2' | 'parts_v1'
  /** Multi-part PRE parts, in A/B/C order. Only enabled parts with content. */
  parts?: PrePartResolved[]
  // ── v2 completion-report sections ──
  attendance?: string
  service_type?: string
  executive_summary?: string
  site_conditions?: string[]
  works_rows?: PreWorksRow[]
  methodology?: string
  products_rows?: PreProductRow[]
  waste?: PreWasteBlock
  outcome_verification?: string
  recommendations?: string[]
  compliance?: string
  limitations?: string
  // ── legacy scope-line layout ──
  opening_html?: string
  scope_lines: PreScopeLineResolved[]
  area_notes?: PreAreaNoteResolved[]
  closing_html?: string
  technician_signoff?: string
  completed_by?: string
  /** Printed as a watermark when the invoice is unpaid. */
  unsigned_copy?: boolean
  /** When false, the printed report omits photos. Unset means photos are included. */
  include_photos?: boolean
  /** Manual order of report images. Absent means upload order, oldest first. */
  report_image_ids?: string[]
  /** True once staff chose the images: report_image_ids is then exactly the images. Unset: it only orders the progress photos. */
  report_images_chosen?: boolean
  /** Multi-part only: photos printed under Before Remediation. When either list is set, the image appendix is not printed. */
  before_photo_ids?: string[]
  /** Multi-part only: photos printed under After Remediation. */
  after_photo_ids?: string[]
}

/** A PRE scope line with the quoted text context snapshot baked in for printing. */
export type PreScopeLineResolved =
  | {
      kind: 'from_quote'
      source_line_id: string
      /** Section grouping label for the printed doc (e.g. "Section 2 — Contents removal"). */
      section_label?: string
      /** Snapshot of the quoted line title/detail at compose time. */
      quoted_title: string
      quoted_detail?: string
      quoted_qty?: number
      quoted_unit?: string
      actual_qty?: number
      actual_unit?: string
      /** Note rendered to print-safe HTML at compose time. */
      note_html?: string
      photo_ids?: string[]
    }
  | {
      kind: 'added'
      title: string
      qty?: number
      unit?: string
      note_html?: string
      photo_ids?: string[]
    }

/** A PRE area note with note rendered to HTML and photos referenced by id. */
export interface PreAreaNoteResolved {
  area_name: string
  intro_html?: string
  photos?: { photo_id: string; caption?: string }[]
}

export interface CertificateOfDecontaminationContent {
  title: string
  reference: string
  date_of_works: string
  works_summary: string
  decontamination_standard: string
  products_used: string
  outcome_statement: string
  limitations: string
  certifier_statement: string
  completed_by?: string
}

export interface WasteDisposalManifestContent {
  title: string
  reference: string
  collection_date: string
  waste_items: WasteItem[]
  transport_details: string
  declaration: string
  completed_by?: string
  loads?: WasteDisposalManifestLoadSnapshot[]
  totals?: Pick<DisposalManifestTotals, 'load_count' | 'volume_m3' | 'weight_kg' | 'distance_km' | 'dump_fees'> & {
    skip_fees?: number
    cost_per_m3?: number | null
    prepaid_m3?: number | null
    /** Sum of each load's price, after any per-load edits. */
    waste_gross?: number | null
    trailer_ute_fees?: number | null
    prepaid_value?: number | null
    price_total?: number | null
    skip_fees_ex?: number | null
    dump_fees_ex?: number | null
    trailer_ute_fees_inc?: number | null
    prepaid_value_inc?: number | null
    price_total_ex?: number | null
    trailer_fees_ex?: number | null
    trailer_fees_inc?: number | null
    ute_fees_ex?: number | null
    ute_fees_inc?: number | null
    other_fees_ex?: number | null
    other_fees_inc?: number | null
    skip_hire_ex?: number | null
    skip_hire_inc?: number | null
    skip_waste_ex?: number | null
    skip_waste_inc?: number | null
  }
  /** Contents removal (m³ × rate), labour, call-out fee, and GST. Absent on records composed before it was added. */
  summary?: {
    volume_m3: number | null
    rate_per_m3: number | null
    /** Return-trip kilometres and the rate charged on them. Absent on records composed before distance was charged. */
    distance_km?: number | null
    rate_per_km?: number | null
    charges: FixedCharges
    summary: RecordSummary
  }
}

export interface StatementLedgerLine {
  label: string
  ex: number
  inc: number
  strong?: boolean
}

/** Model 2: the records' totals, less the deposit, plus an optional adjustment. */
export interface StatementOfAccountsV2Content {
  model_version: 2
  title: string
  reference: string
  site_address: string
  charges_gst: boolean
  /** Original estimates, shown as a paragraph. Never part of the calculation. Empty when there are no quotes. */
  estimates_note: string
  /** Ex GST: surface cleaning, contents removal, biohazard cleaning. */
  lines: { label: string; amount_ex: number }[]
  total_ex: number
  gst: number
  total_inc: number
  /** Inc GST when the statement charges GST. */
  deposit: number
  deposit_date: string
  /** Invoice 1 was paid in full up front: deposit is the whole estimate. Absent on statements issued before it. */
  invoice1_paid_in_full?: boolean
  /** The credit note was applied against invoice 1 in Xero when the statement was saved. Until then invoice 1 has no pay button. */
  credit_note_applied?: boolean
  adjustment: number | null
  adjustment_reason: string
  balance: number
  invoice_number: string
  invoice_url: string
  /** Invoice 2 or credit note for the difference between actual and estimate. Absent on statements issued before it. */
  invoice2_number?: string
  invoice2_url?: string
  /** Credit note for what came in lower than the estimate. Absent on statements issued before it. */
  credit_note_number?: string
  /** Sum of the quotes in the statement's GST basis, as invoiced on invoice 1. Null without quotes. */
  estimate_total?: number | null
  /** Actual against estimate per quote, ex GST, where they differ. Invoice 2 is made of these. */
  adjustment_lines?: { label: string; actual_ex: number; estimate_ex: number }[]
  /** Why the statement cannot be issued. Printing is refused while any remain. */
  problems: string[]
  payment_terms?: string
  due_date?: string
}

/** Model 1. Issued statements keep this shape and print as they were. */
export interface StatementOfAccountsContent {
  model_version?: 1
  title: string
  reference: string
  site_address: string
  quote_reference: string
  /** Code of the latest saved house survey, when one exists. */
  survey_reference?: string
  disposal_reference: string
  gst_mode: QuoteGstMode
  quote_ex: number
  quote_gst: number
  quote_inc: number
  disposal: number
  deposit_taken: boolean
  deposit_entered: number
  deposit_ex: number
  owing_ex: number
  gst: number
  owing_inc: number
  original_owing_ex?: number
  original_owing_inc?: number
  new_invoice_ex?: number
  new_invoice_inc?: number
  remeasured?: boolean
  invoice1_revised_ex?: number | null
  invoice1_revised_inc?: number | null
  remeasure_ex?: number
  remeasure_inc?: number
  invoice2_owing_ex?: number
  invoice2_owing_inc?: number
  job_total_ex?: number | null
  job_total_inc?: number | null
  /** Present when the statement dollars were typed, not taken from the quote. */
  ledger?: boolean
  has_invoice2?: boolean
  lines?: StatementLedgerLine[]
  original_invoice_number: string
  original_invoice_url: string
  new_invoice_number: string
  new_invoice_url: string
  /** Square metres by survey area. Printed above invoice 1 and left out of the balance. */
  survey_areas?: { label: string; sqm: number | null; total?: number | null }[] | null
  /** GST-inclusive parts of invoice 1. Omitted lines are blank. */
  invoice1_callout?: number | null
  invoice1_contents?: number | null
  invoice1_cleaning?: number | null
  /** Cubic metres on invoice 2. Not included in the dollar total. */
  invoice2_m3?: number | null
  invoice2_skips?: number | null
  invoice2_trailers?: number | null
  invoice2_utes?: number | null
  invoice2_tip_receipts?: number | null
  /** Positive dollars taken off invoice 2. */
  invoice2_prepaid?: number | null
  /** Signed dollars on the last invoice balance. Printed with its reason. */
  manual_adjustment_inc?: number | null
  manual_adjustment_reason?: string
  deposit_date?: string
  adjustment_reason?: string
  /** Xero AmountDue for invoice 1, when the caller has it. Compared, not fetched. */
  xero_original_amount_due?: number | null
  /** Xero AmountDue for invoice 2, when the caller has it. Compared, not fetched. */
  xero_new_amount_due?: number | null
  payment_terms?: string
  due_date?: string
  /**
   * 2 = one document in three sections (survey rooms, contents disposal record,
   * invoice summary) from the snapshots below. Missing = the earlier layout,
   * survey rooms under Cleaning on invoice 1; kept so issued statements print
   * as they were.
   */
  layout_version?: number
  /** House Survey rooms as they stood when the statement was generated. Null when the job has no survey. */
  survey_snapshot?: StatementSurveySnapshot | null
  /** Contents Disposal Record facts as they stood when the statement was generated. Null when the job has no CDR. */
  disposal_snapshot?: StatementDisposalSnapshot | null
}

export interface StatementSurveyRoom {
  name: string
  sqm: number | null
  /** Dollars per m² ex GST, as the House Survey prices it. */
  rate_ex: number | null
  line_ex: number | null
  line_inc: number | null
}

export interface StatementSurveySnapshot {
  reference: string
  rooms: StatementSurveyRoom[]
  total_sqm: number
  subtotal_ex: number | null
  gst: number | null
  total_value_inc: number | null
}

export interface StatementDisposalSnapshot {
  reference: string
  total_m3: number | null
  load_count: number
  vehicles: { type: string; label: string; count: number }[]
  distance_km: number | null
  weight_kg: number | null
  /** Cubic metres typed on invoice 2, shown when it differs from the CDR total. */
  invoiced_m3: number | null
}

export interface PaymentReminderContent {
  title: string
  reference: string
  site_address: string
  letter_date: string
  payer_name: string
  payer_address: string
  payer_abn: string
  guarantor_name: string
  guarantor_address: string
  guarantee_reference: string
  statement_lines: StatementLedgerLine[]
  charges_gst: boolean
  late_invoices: {
    label: string
    submitted: string
    due: string
    days_late: number
    amount_inc: number
  }[]
  late_total_inc: number
  pay_by: string
  demand_on: string
  final_on: string
  paragraphs: string[]
  error: string
}

export interface JSAContent {
  title: string
  reference: string
  job_description: string
  steps: WorkStep[]
  ppe_required: string
  emergency_contacts: string
  sign_off: string
  completed_by?: string
}

export interface NDAContent {
  title: string
  reference: string
  parties: string
  confidential_information_definition: string
  obligations: string
  exceptions: string
  term: string
  remedies: string
  governing_law: string
  completed_by?: string
  /** @deprecated Legacy */
  acceptance?: string
}

export interface RiskAssessmentContent {
  title: string
  reference: string
  site_description: string
  assessment_date: string
  assessor: string
  risks: RiskRow[]
  overall_risk_rating: string
  recommendations: string
  review_date: string
  completed_by?: string
}

export type AnyDocContent =
  | QuoteContent
  | SOWContent
  | AssessmentDocumentContent
  | SWMSContent
  | AuthorityToProceedContent
  | EngagementAgreementContent
  | ReportContent
  | PostRemediationEvaluationContent
  | CertificateOfDecontaminationContent
  | WasteDisposalManifestContent
  | JSAContent
  | NDAContent
  | RiskAssessmentContent

/* Photo with an optional base64 data URL, used when embedding images
   into react-pdf renders (which cannot fetch remote URLs directly). */
export interface PhotoWithData extends Photo {
  dataUrl?: string
}

// ── Multi-tenant ──────────────────────────────────────────────────────────────

/* Top-level tenant record. Every job, person, document, and photo belongs to
   an org via org_id. is_active is used for soft-delete / suspension. */
export interface Org {
  id: string
  name: string
  slug: string
  custom_domain?: string
  plan: 'solo' | 'team' | 'business'
  seat_limit: number
  /** Platform-tunable flags: `show_quick_feedback`, `training_education`, `consultation` (Consultation home tile), etc. */
  features: Record<string, boolean>
  is_active: boolean
  created_at: string
}

/*
 * TeamCapabilities — capabilities-based permission model.
 *
 * Rather than checking role === 'admin' throughout the UI, every permission
 * gate checks a specific capability here. This allows admins to grant
 * individual capabilities to members without promoting them to full admin.
 *
 * assign_team_members is a 3-level enum:
 *   'none'  — cannot assign team to any job
 *   'own'   — can assign on jobs they are already assigned to
 *   'all'   — can assign on any job
 *
 * Admins always receive ALL_CAPABILITIES. Managers receive
 * DEFAULT_MANAGER_CAPABILITIES merged with their custom caps from org_users.capabilities.
 */
export interface TeamCapabilities {
  // Jobs
  view_all_jobs:       boolean
  create_jobs:         boolean
  edit_job_details:    boolean
  change_job_status:   boolean
  assign_team_members: 'none' | 'own' | 'all'
  // Assessment
  view_assessment:     boolean
  edit_assessment:     boolean
  use_smartfill:       boolean
  // Quote
  view_quote:          boolean
  edit_quote:          boolean
  // Documents
  generate_documents:  boolean
  edit_documents:      boolean
  send_documents:      boolean
  // Photos
  upload_photos_assigned: boolean
  upload_photos_any:   boolean
  // Team
  invite_team_members: boolean
  view_team_profiles:  boolean
  // Messaging
  send_sms:            boolean
  // Settings
  edit_settings:       boolean
  // Job Home sub-tabs — one cap per phase in HOME_SECTIONS. Admin toggles per member
  // via the team profile; admins/managers see all. Added when Home was redesigned
  // around the 10-phase workflow; UI does not gate on these yet (see Phase 5 plan).
  view_home_initial_contact:   boolean
  view_home_onsite_assessment: boolean
  view_home_scope_of_work:     boolean
  view_home_quote:             boolean
  view_home_legal:             boolean
  view_home_safety_compliance: boolean
  view_home_plan:              boolean
  view_home_execute:           boolean
  view_home_verify:            boolean
  view_home_review:            boolean
}

/* Home sub-tab defaults — granular Job Home phase visibility. Admin/manager get
   all ten on; members get all ten off until an admin flips them in the profile. */
const ALL_HOME_SECTION_CAPS = {
  view_home_initial_contact: true,
  view_home_onsite_assessment: true,
  view_home_scope_of_work: true,
  view_home_quote: true,
  view_home_legal: true,
  view_home_safety_compliance: true,
  view_home_plan: true,
  view_home_execute: true,
  view_home_verify: true,
  view_home_review: true,
} as const

const NO_HOME_SECTION_CAPS = {
  view_home_initial_contact: false,
  view_home_onsite_assessment: false,
  view_home_scope_of_work: false,
  view_home_quote: false,
  view_home_legal: false,
  view_home_safety_compliance: false,
  view_home_plan: false,
  view_home_execute: false,
  view_home_verify: false,
  view_home_review: false,
} as const

/* Full access — assigned to every admin/owner. */
export const ALL_CAPABILITIES: TeamCapabilities = {
  view_all_jobs: true, create_jobs: true, edit_job_details: true,
  change_job_status: true, assign_team_members: 'all',
  view_assessment: true, edit_assessment: true, use_smartfill: true,
  view_quote: true, edit_quote: true,
  generate_documents: true, edit_documents: true, send_documents: true,
  upload_photos_assigned: true, upload_photos_any: true,
  invite_team_members: true, view_team_profiles: true,
  send_sms: true, edit_settings: true,
  ...ALL_HOME_SECTION_CAPS,
}

/* Manager defaults — oversees jobs and team, no admin settings/pricing/docs. */
export const DEFAULT_MANAGER_CAPABILITIES: TeamCapabilities = {
  view_all_jobs: true, create_jobs: true, edit_job_details: true,
  change_job_status: true, assign_team_members: 'all',
  view_assessment: true, edit_assessment: true, use_smartfill: true,
  view_quote: true, edit_quote: false,
  generate_documents: false, edit_documents: false, send_documents: false,
  upload_photos_assigned: true, upload_photos_any: true,
  invite_team_members: true, view_team_profiles: true,
  send_sms: true, edit_settings: false,
  ...ALL_HOME_SECTION_CAPS,
}

/* Minimum access for a field worker. Merged with any custom capabilities
   stored in org_users.capabilities so admins can selectively unlock more. */
export const DEFAULT_MEMBER_CAPABILITIES: TeamCapabilities = {
  view_all_jobs: false, create_jobs: false, edit_job_details: false,
  change_job_status: false, assign_team_members: 'none',
  view_assessment: false, edit_assessment: false, use_smartfill: false,
  view_quote: false, edit_quote: false,
  generate_documents: false, edit_documents: false, send_documents: false,
  upload_photos_assigned: true, upload_photos_any: false,
  invite_team_members: false, view_team_profiles: false,
  send_sms: false, edit_settings: false,
  ...NO_HOME_SECTION_CAPS,
}

/* Join table linking a Clerk user to an org. person_id links to the people
   table so a team member's org_user row can reference their staff profile. */
export interface OrgUser {
  id: string
  org_id: string
  clerk_user_id: string
  role: 'admin' | 'manager' | 'team_lead' | 'member' | 'client' | 'property_manager' | 'body_corp' | 'platform_owner' | 'platform_admin'
  capabilities: TeamCapabilities
  person_id: string | null
  is_active: boolean
  created_at: string
}

/* ─────────────────────────── Commercial trade accounts ───────────────────────
   Client-side counterpart to org_users: a company we invoice repeatedly, whose
   contacts log in at accounts.<brand>.com.au via magic link (no Clerk).
   Tables created in supabase-migration-047-commercial-accounts.sql.
   ─────────────────────────────────────────────────────────────────────────── */

export type ClientAccountStatus = 'active' | 'suspended' | 'closed'

export interface ClientAccount {
  id: string
  org_id: string
  /** Which trading brand's accounts area this account belongs to. */
  trading_name: JobTradingName
  legal_name: string
  trading_as: string
  abn: string
  billing_email: string
  billing_address: string
  phone: string

  /*
   * Trade account application (048). The client's admin officer fills these in
   * themselves; they are what a credit check and personalised terms are built
   * from. All nullable — accounts created before 048 read as unsubmitted.
   */
  /** Registered head office, distinct from billing_address. */
  head_office_address: string | null
  director_name: string | null
  director_email: string | null
  director_phone: string | null
  /** Whoever actually releases payment. Not necessarily a portal login. */
  finance_contact_name: string | null
  finance_contact_title: string | null
  finance_contact_email: string | null
  finance_contact_phone: string | null
  payment_terms: string | null
  payment_run_days: string | null
  payment_method: string | null
  purchase_order_required: boolean
  reference1_company: string | null
  reference1_contact: string | null
  reference1_phone: string | null
  reference1_email: string | null
  reference2_company: string | null
  reference2_contact: string | null
  reference2_phone: string | null
  reference2_email: string | null
  /** Set on Submit for review. While set, the portal refuses profile writes. */
  application_submitted_at: string | null
  application_submitted_by_contact_id: string | null
  application_reopened_at: string | null
  application_reopened_by_user_id: string | null

  /** Internal staff notes — never returned by portal routes. */
  notes: string
  status: ClientAccountStatus
  /** Version string from lib/portal/terms.ts; NULL until T&Cs are accepted. */
  terms_version: string | null
  terms_accepted_at: string | null
  terms_accepted_by_contact_id: string | null
  terms_accepted_ip: string | null
  terms_accepted_user_agent: string | null
  created_at: string
  updated_at: string
  created_by_user_id: string
  updated_by_user_id: string
}

export interface ClientAccountContact {
  id: string
  org_id: string
  account_id: string
  name: string
  email: string
  phone: string
  title: string
  is_primary: boolean
  /** Gates quote acceptance — not every contact can commit the company. */
  can_accept_quotes: boolean
  status: 'active' | 'disabled'
  last_login_at: string | null
  invited_at: string | null
  created_at: string
  updated_at: string
}

/** Append-only evidence that a contact accepted a quote under given T&Cs. */
export interface QuoteAcceptance {
  id: string
  org_id: string
  account_id: string
  /**
   * Null once the referenced record is deleted — the acceptance row outlives the
   * contact, job and document it points at, and the denormalised contact_name /
   * quote_reference / quote_total below carry the evidence.
   */
  contact_id: string | null
  job_id: string | null
  document_id: string | null
  contact_name: string
  contact_email: string
  quote_total: number | null
  quote_reference: string
  terms_version: string
  accepted_at: string
  ip: string
  user_agent: string
}

/** Shape returned by GET /api/portal/me — the portal's own session context. */
export interface PortalMe {
  contact: Pick<ClientAccountContact, 'id' | 'name' | 'email' | 'title' | 'can_accept_quotes'>
  account: Pick<
    ClientAccount,
    | 'id'
    | 'trading_name'
    | 'legal_name'
    | 'trading_as'
    | 'abn'
    | 'billing_email'
    | 'billing_address'
    | 'phone'
    | 'status'
    | 'terms_version'
    | 'terms_accepted_at'
    | 'head_office_address'
    | 'director_name'
    | 'director_email'
    | 'director_phone'
    | 'finance_contact_name'
    | 'finance_contact_title'
    | 'finance_contact_email'
    | 'finance_contact_phone'
    | 'payment_terms'
    | 'payment_run_days'
    | 'payment_method'
    | 'purchase_order_required'
    | 'reference1_company'
    | 'reference1_contact'
    | 'reference1_phone'
    | 'reference1_email'
    | 'reference2_company'
    | 'reference2_contact'
    | 'reference2_phone'
    | 'reference2_email'
    | 'application_submitted_at'
  >
  brand: { label: string; email: string }
  /** True when terms_version matches the current published version. */
  terms_current: boolean
  terms_version_required: string
}
