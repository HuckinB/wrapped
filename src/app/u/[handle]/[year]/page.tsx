import { notFound } from "next/navigation";
import { WrappedView } from "@/components/wrapped-view";
import { getUserByHandle } from "@/lib/users";

export const dynamic = "force-dynamic";

export default async function FriendYearPage({ params }: { params: Promise<{ handle: string; year: string }> }) {
  const { handle, year } = await params;
  const user = await getUserByHandle(handle);
  if (!user) notFound();
  return <WrappedView user={user} year={year} friend />;
}
