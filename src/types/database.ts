// TypeScript mirror of the Supabase Postgres schema (see supabase/migrations).
// This is the single source of truth for DB-shaped types across the app.
// If you change the SQL schema, update these types to match.

export type InvoiceSchedule = 'none' | 'weekly' | 'monthly'
export type BillingType = 'hourly' | 'flat_per_entry'
export type InvoiceStatus = 'draft' | 'sent' | 'paid'
export type GeneratedBy = 'manual' | 'schedule'
export type WeekStartsOn = 'monday' | 'sunday'

export interface Client {
  id: string
  name: string
  contact_name: string | null
  email: string | null
  default_rate: number | null
  invoice_schedule: InvoiceSchedule
  notes: string | null
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface Project {
  id: string
  client_id: string
  name: string
  billing_type: BillingType
  hourly_rate: number | null
  flat_amount: number | null
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface TimeEntry {
  id: string
  project_id: string
  date: string
  started_at: string | null
  stopped_at: string | null
  duration_minutes: number
  notes: string | null
  is_running: boolean
  snapshot_rate: number | null
  snapshot_amount: number | null
  invoice_id: string | null
  created_at: string
  updated_at: string
}

export interface Invoice {
  id: string
  invoice_number: number
  client_id: string
  period_start: string | null
  period_end: string | null
  status: InvoiceStatus
  subtotal: number
  tax_set_aside_pct: number
  tax_set_aside_amount: number
  generated_by: GeneratedBy
  issued_at: string | null
  sent_at: string | null
  paid_at: string | null
  created_at: string
  updated_at: string
}

export interface Settings {
  id: number
  tax_set_aside_pct: number
  week_starts_on: WeekStartsOn
  weekly_cutoff_time: string
  timezone: string
  business_name: string | null
  business_address: string | null
  business_email: string | null
  business_url: string | null
  business_tagline: string | null
  next_invoice_number: number
  created_at: string
  updated_at: string
}

// Insert/update payload helpers (id + timestamps are DB-managed).
export type ClientInput = Partial<
  Omit<Client, 'id' | 'created_at' | 'updated_at'>
> & { name: string }
export type ProjectInput = Partial<
  Omit<Project, 'id' | 'created_at' | 'updated_at'>
> & { client_id: string; name: string }
export type SettingsInput = Partial<
  Omit<Settings, 'id' | 'created_at' | 'updated_at'>
>

// Joined shapes used by time-tracking views (Phase 2+).
export type ProjectWithClient = Project & { client: Client }

export interface EnrichedTimeEntry extends TimeEntry {
  project: ProjectWithClient
  invoice?: Pick<Invoice, 'id' | 'invoice_number' | 'status'> | null
}

/** Unique project key for week-grid rows. */
export function comboKey(projectId: string): string {
  return projectId
}
