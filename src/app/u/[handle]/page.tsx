import { redirect } from "next/navigation";

export default async function FriendHome({ params }: { params: Promise<{ handle: string }> }) {
  redirect(`/u/${(await params).handle}/${new Date().getFullYear()}`);
}
