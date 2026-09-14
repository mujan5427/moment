import { MomentView } from "./view";

export const dynamic = "force-dynamic";

export default async function MomentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <MomentView token={token} />;
}
