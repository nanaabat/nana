import { jsonOk } from "@/lib/api/http-error";
import { listExploreDesigners } from "@/lib/db/profiles";

export async function GET(request: Request) {
  try {
    const designers = await listExploreDesigners(48);
    return jsonOk(request, { designers });
  } catch (e) {
    return jsonOk(request, { designers: [] });
  }
}
