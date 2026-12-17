import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import db from "@/lib/db";
import {
  buildProfessionalDocKey,
  getUploadSignedUrl,
  isValidDocType,
  MAX_DOC_SIZE_BYTES,
} from "@/lib/storage/gcs";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    const user = await currentUser();
    const role = (user?.publicMetadata as { role?: string } | undefined)?.role;
    if (role !== "professional") {
      return NextResponse.json(
        { error: "Acesso restrito a profissionais." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const docType = String(body.docType || "").trim();
    const contentType = String(body.contentType || "application/pdf").trim();
    const fileSize = Number(body.fileSize || 0);

    if (!isValidDocType(docType)) {
      return NextResponse.json(
        { error: "Tipo de documento inválido." },
        { status: 400 }
      );
    }

    if (contentType !== "application/pdf") {
      return NextResponse.json(
        { error: "Apenas arquivos em formato PDF (.pdf) são permitidos." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      return NextResponse.json(
        { error: "Arquivo vazio ou inválido." },
        { status: 400 }
      );
    }

    if (fileSize > MAX_DOC_SIZE_BYTES) {
      return NextResponse.json(
        { error: "O arquivo excede o limite máximo de 15 MB." },
        { status: 400 }
      );
    }

    const professional = await db.professional.findFirst({
      where: { clerkUserId: userId },
      orderBy: { created_at: "asc" },
      select: { id: true },
    });

    if (!professional) {
      return NextResponse.json(
        { error: "Cadastro de profissional não encontrado." },
        { status: 404 }
      );
    }

    const objectKey = buildProfessionalDocKey(professional.id, docType);
    const uploadUrl = await getUploadSignedUrl({
      objectKey,
      contentType: "application/pdf",
      expiresInMinutes: 10,
    });

    return NextResponse.json({ uploadUrl, objectKey });
  } catch (error: any) {
    console.error("POST /api/professional/onboarding/upload-url error:", error);
    return NextResponse.json(
      {
        error:
          error?.message ||
          "Erro ao gerar link de envio do documento. Tente novamente.",
      },
      { status: 500 }
    );
  }
}
