import { redirect } from "next/navigation";

/** OOO History was folded into Time Machine. Keep the old path as a soft landing. */
export default function StudioHistoryPage() {
  redirect("/studio");
}
