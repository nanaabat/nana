import { redirect } from "next/navigation";
import { TAKE_BACK_YOUR_TIME_PATH } from "@/lib/nav/marketing-signup";

/** Legacy /pricing URL: free signup, no plan grid. */
export default function PricingPage() {
  redirect(TAKE_BACK_YOUR_TIME_PATH);
}
