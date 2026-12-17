import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import db from "@/lib/db";
import {
  DOC_META,
  getDownloadSignedUrl,
  isValidDocType,
  slugifyName,
} from "@/lib/storage/gcs";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string; type: string }> }
) {
  try {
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

    const { id, type } = await context.params;
    if (!isValidDocType(type)) {
      return NextResponse.json(
        { error: "Tipo de documento inválido." },
        { status: 400 }
      );
    }

    const professional = await db.professional.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        doc_residence_key: true,
        doc_cnh_key: true,
        doc_council_key: true,
      },
    });

    if (!professional) {
      return NextResponse.json(
        { error: "Profissional não encontrado." },
        { status: 404 }
      );
    }

    const meta = DOC_META[type];
    const objectKey = professional[meta.dbField];
    if (!objectKey) {
      return NextResponse.json(
        { error: `${meta.label} ainda não foi enviado por este profissional.` },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") === "view" ? "view" : "download";
    const downloadFilename = `${meta.filenamePrefix}_${slugifyName(professional.name)}.pdf`;

    const signedUrl = await getDownloadSignedUrl({
      objectKey,
      downloadFilename,
      inline: mode === "view",
      expiresInMinutes: 5,
    });

    return NextResponse.redirect(signedUrl);
  } catch (error: any) {
    console.error("GET /api/professionals/[id]/documents/[type] error:", error);
    return NextResponse.json(
      { error: error?.message || "Erro ao acessar documento." },
      { status: 500 }
    );
  }
}
