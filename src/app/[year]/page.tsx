import { notFound } from "next/navigation";
import { WrappedView } from "@/components/wrapped-view";
import { OWNER, getUserById } from "@/lib/users";

export const dynamic = "force-dynamic";

export default async function YearPage({ params }: { params: Promise<{ year: string }> }) {
  const user = await getUserById(OWNER);
  if (!user) notFound();
  return <WrappedView user={user} year={(await params).year} friend={false} />;
}
