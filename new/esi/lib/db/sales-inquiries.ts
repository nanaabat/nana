import { randomBytes } from "crypto";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { ContactSalesTopicId } from "@/lib/contact-sales/contact-sales-content";

export type SalesInquiryStatus = "new" | "slots_sent" | "booked" | "declined" | "closed";
export type SalesInquiryPriority = "normal" | "high";

export type SalesInquiryRow = {
  id: string;
  email: string;
  company: string | null;
  topic: string;
  message: string | null;
  status: SalesInquiryStatus;
  priority: SalesInquiryPriority;
  book_token: string;
  booking_id: string | null;
  admin_notes: string | null;
  received_email_sent_at: string | null;
  slots_sent_at: string | null;
  created_at: string;
  updated_at: string;
};

function newBookToken(): string {
  return randomBytes(24).toString("hex");
}

export async function insertSalesInquiry(input: {
  email: string;
  company?: string;
  topic: ContactSalesTopicId | string;
  message?: string;
}): Promise<
  | { ok: true; inquiry: SalesInquiryRow }
  | { ok: false; reason: "not_configured" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const book_token = newBookToken();
  const { data, error } = await admin
    .from("sales_inquiries")
    .insert({
      email: input.email.trim().toLowerCase(),
      company: input.company?.trim() || null,
      topic: input.topic,
      message: input.message?.trim() || null,
      status: "new",
      priority: "normal",
      book_token,
    })
    .select("*")
    .single();

  if (error) {
    console.error("[sales-inquiries] insert", error.message);
    return { ok: false, reason: "db_error", detail: error.message };
  }

  return { ok: true, inquiry: data as SalesInquiryRow };
}

export async function getSalesInquiryById(id: string): Promise<SalesInquiryRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("sales_inquiries")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data as SalesInquiryRow;
}

export async function getSalesInquiryByToken(token: string): Promise<SalesInquiryRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !token.trim()) return null;
  const { data, error } = await admin
    .from("sales_inquiries")
    .select("*")
    .eq("book_token", token.trim())
    .maybeSingle();
  if (error || !data) return null;
  return data as SalesInquiryRow;
}

export async function listSalesInquiries(limit = 150): Promise<SalesInquiryRow[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("sales_inquiries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    if (/sales_inquiries|relation|does not exist/i.test(error.message)) return null;
    console.error("[sales-inquiries] list", error.message);
    return null;
  }
  return (data ?? []) as SalesInquiryRow[];
}

export async function markSalesReceivedEmailSent(id: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const now = new Date().toISOString();
  await admin
    .from("sales_inquiries")
    .update({
      received_email_sent_at: now,
      slots_sent_at: now,
      status: "slots_sent",
      updated_at: now,
    })
    .eq("id", id)
    .in("status", ["new", "slots_sent"]);
}

export async function markSalesSlotsSent(id: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const now = new Date().toISOString();
  await admin
    .from("sales_inquiries")
    .update({
      slots_sent_at: now,
      status: "slots_sent",
      updated_at: now,
    })
    .eq("id", id)
    .neq("status", "booked");
}

export async function attachSalesDemoBooking(params: {
  inquiryId: string;
  bookingId: string;
}): Promise<{ ok: true } | { ok: false; reason: "not_configured" | "db_error" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const { error } = await admin
    .from("sales_inquiries")
    .update({
      booking_id: params.bookingId,
      status: "booked",
      // Rotate token so the emailed book link cannot be reused after booking.
      book_token: newBookToken(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.inquiryId);

  if (error) {
    console.error("[sales-inquiries] attach booking", error.message);
    return { ok: false, reason: "db_error" };
  }
  return { ok: true };
}

export async function updateSalesInquiryAdmin(params: {
  id: string;
  action: "decline" | "close" | "priority" | "notes";
  priority?: SalesInquiryPriority;
  notes?: string;
}): Promise<{ ok: true } | { ok: false; reason: "not_configured" | "db_error" | "not_found" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (params.action === "decline") patch.status = "declined";
  if (params.action === "close") patch.status = "closed";
  if (params.action === "priority" && params.priority) patch.priority = params.priority;
  if (params.action === "notes" && params.notes !== undefined) {
    patch.admin_notes = params.notes.slice(0, 4000) || null;
  }

  const { data, error } = await admin
    .from("sales_inquiries")
    .update(patch)
    .eq("id", params.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[sales-inquiries] update", error.message);
    return { ok: false, reason: "db_error" };
  }
  if (!data) return { ok: false, reason: "not_found" };
  return { ok: true };
}

export async function getSalesInquiryByBookingId(
  bookingId: string,
): Promise<SalesInquiryRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("sales_inquiries")
    .select("*")
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (error || !data) return null;
  return data as SalesInquiryRow;
}
