import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function PortalRedirectPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect("/sign-in");
  }

  const user = await currentUser();
  const role = (
    (user?.publicMetadata as { role?: string } | undefined)?.role || ""
  )
    .toString()
    .trim()
    .toLowerCase();

  if (role === "admin") {
    redirect("/admin");
  }

  redirect("/professional");
}
