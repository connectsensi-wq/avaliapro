import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import db from "@/lib/db";

async function requireAdmin() {
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  let role = (
    (sessionClaims?.metadata as { role?: string } | undefined)?.role || ""
  )
    .toString()
    .trim()
    .toLowerCase();

  if (role !== "admin") {
    const user = await currentUser();
    role = ((user?.publicMetadata as { role?: string } | undefined)?.role || "")
      .toString()
      .trim()
      .toLowerCase();
  }

  if (role !== "admin") {
    return NextResponse.json(
      { error: "Acesso restrito a administradores." },
      { status: 403 }
    );
  }

  return null;
}

// GET /api/admin/notifications
export async function GET(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId")?.trim() || null;

    const where = companyId ? { OR: [{ companyId }, { companyId: null }] } : {};

    const [notifications, unreadCount] = await Promise.all([
      db.adminNotification.findMany({
        where,
        orderBy: { created_at: "desc" },
        take: 50,
        include: {
          professional: {
            select: {
              id: true,
              name: true,
              companyId: true,
            },
          },
        },
      }),
      db.adminNotification.count({
        where: { ...where, read_at: null },
      }),
    ]);

    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    console.error("GET /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar notificações." },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/notifications — marca 1 notificação ou todas como lidas
export async function PATCH(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await req.json();
    const now = new Date();

    if (body?.markAll) {
      const companyId = body?.companyId ? String(body.companyId).trim() : null;
      const where = companyId
        ? { read_at: null, OR: [{ companyId }, { companyId: null }] }
        : { read_at: null };

      await db.adminNotification.updateMany({
        where,
        data: { read_at: now },
      });

      return NextResponse.json({ success: true });
    }

    const id = String(body?.id || "").trim();
    if (!id) {
      return NextResponse.json(
        { error: "ID da notificação é obrigatório." },
        { status: 400 }
      );
    }

    await db.adminNotification.updateMany({
      where: { id, read_at: null },
      data: { read_at: now },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar notificação." },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/notifications — exclui 1 notificação (por ?id=... ou body.id)
export async function DELETE(req: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id")?.trim() || "";

    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = String(body?.id || "").trim();
    }

    if (!id) {
      return NextResponse.json(
        { error: "ID da notificação é obrigatório." },
        { status: 400 }
      );
    }

    await db.adminNotification.deleteMany({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: "Erro ao excluir notificação." },
      { status: 500 }
    );
  }
}
