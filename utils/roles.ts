import { Roles } from "@/types/global";
import { auth } from "@clerk/nextjs/server";

export const getRole = async (): Promise<"admin" | "professional"> => {
  const { sessionClaims } = await auth();
  const raw = (
    (sessionClaims?.metadata as { role?: string } | undefined)?.role || ""
  )
    .toString()
    .trim()
    .toLowerCase();

  return raw === "admin" ? "admin" : "professional";
};

export const checkRole = async (role: Roles) => {
  const currentRole = await getRole();
  return currentRole === role.toLowerCase();
};
