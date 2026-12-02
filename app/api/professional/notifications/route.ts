import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import db from "@/lib/db";

async function getProfessionalIdsForSession(): Promise<string[] | null> {
  const { userId } = await auth();
  if (!userId) return null;

  let profs = await db.professional.findMany({
    where: { clerkUserId: userId },
    select: { id: true },
  });

  if (profs.length === 0) {
    const user = await currentUser();
    const email = user?.emailAddresses?.[0]?.emailAddress?.trim().toLowerCase();
    if (email) {
      profs = await db.professional.findMany({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      });
    }
  }

  return profs.map((p) => p.id);
}

export async function GET() {
  try {
    const professionalIds = await getProfessionalIdsForSession();
    if (!professionalIds) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    if (professionalIds.length === 0) {
      return NextResponse.json({ notifications: [], unreadCount: 0 });
    }

    const notifications = await db.professionalNotification.findMany({
      where: { professional_id: { in: professionalIds } },
      orderBy: { created_at: "desc" },
      take: 40,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        read_at: true,
        created_at: true,
      },
    });

    const unreadCount = notifications.filter((n) => !n.read_at).length;
    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    console.error("GET /api/professional/notifications error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar mensagens" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const professionalIds = await getProfessionalIdsForSession();
    if (!professionalIds) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    if (professionalIds.length === 0) {
      return NextResponse.json({ success: true });
    }

    const body = await req.json().catch(() => ({}));
    const now = new Date();

    if (body?.markAll) {
      await db.professionalNotification.updateMany({
        where: {
          professional_id: { in: professionalIds },
          read_at: null,
        },
        data: { read_at: now },
      });
    } else if (body?.id) {
      await db.professionalNotification.updateMany({
        where: {
          id: String(body.id),
          professional_id: { in: professionalIds },
        },
        data: { read_at: now },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/professional/notifications error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar leitura das mensagens" },
      { status: 500 }
    );
  }
}
