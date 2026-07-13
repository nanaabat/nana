import type {
  OpsHostEnv,
  OpsTodoCategory,
  OpsTodoSource,
  OpsTodoStatus,
} from "@/lib/db/ops-todos";

export type OpsTodoFeedOrigin = "stored" | "projected";

export type OpsTodoFeedItem = {
  id: string;
  title: string;
  category: OpsTodoCategory;
  status: OpsTodoStatus;
  notes: string | null;
  due_on: string | null;
  starts_at: string | null;
  host_env: OpsHostEnv | null;
  mvp_group_id: string | null;
  source: OpsTodoSource | "projected_calendar" | "projected_issue";
  source_ref: string | null;
  origin: OpsTodoFeedOrigin;
  editable: boolean;
  href: string | null;
  kind_label: string | null;
};
