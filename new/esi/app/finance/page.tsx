import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";
import { redirect } from "next/navigation";

/** Legacy path — keep for bookmarks; opaque ledger lives at OPS_LEDGER_PATH. */
export default function FinanceRedirectPage() {
  redirect(OPS_LEDGER_PATH);
}
