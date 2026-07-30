import { TestStationDoneClient } from "@/components/beta/TestStationDoneClient";

export default async function TestStationDonePage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const sp = await searchParams;
  return <TestStationDoneClient token={sp.t?.trim() || ""} />;
}
