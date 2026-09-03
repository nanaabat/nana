import { redirect } from "next/navigation";

/** Legacy installer URL. Dood is the CAD adapter. */
export default function OooModelsRedirectPage() {
  redirect("/dood");
}
