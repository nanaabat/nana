import { FOUNDER_STORY_HREF } from "@/lib/careers/careers-content";
import { redirect } from "next/navigation";

/** Legacy careers URL → canonical About / founder story. */
export default function CareersFounderStoryRedirect() {
  redirect(FOUNDER_STORY_HREF);
}
