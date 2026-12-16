import { NextResponse } from "next/server";
import crypto from "crypto";
import { auth, clerkClient } from "@clerk/nextjs/server";
import db from "@/lib/db";
import { getBRTDate, getClerkUserName } from "@/lib/get-user-name";
import { sendProfessionalWelcomeEmail } from "@/lib/email/professional-welcome";

async function requireAdmin() {
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }
  const role = (
    (sessionClaims?.metadata as { role?: string } | undefined)?.role || ""
  )
    .toString()
    .trim()
    .toLowerCase();

  if (role !== "admin") {
    return NextResponse.json(
      { error: "Acesso restrito a administradores" },
      { status: 403 }
    );
  }
  return null;
}

function generateTempPassword(): string {
  // Gera senha forte e legível (ex: Vm#4k9P2qR7!) compatível com a política do Clerk
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(8);
  let randomPart = "";
  for (let i = 0; i < 8; i++) {
    randomPart += chars[bytes[i] % chars.length];
  }
  return `Vm#${randomPart}!9`;
}

function extractClerkErrorMessage(error: any, fallback: string): string {
  const firstError = error?.errors?.[0];
  if (firstError?.longMessage) return firstError.longMessage;
  if (firstError?.message) return firstError.message;
  if (error?.message) return error.message;
  return fallback;
}

// GET /api/professionals/[id]/clerk-account
// Verifica o status real da conta Clerk vinculada (ou se já existe conta pelo e-mail)
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { id } = await context.params;
    const professional = await db.professional.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        cpf: true,
        clerkUserId: true,
      },
    });

    if (!professional) {
      return NextResponse.json(
        { error: "Profissional não encontrado" },
        { status: 404 }
      );
    }

    const client = await clerkClient();

    // 1. Verifica usuário pelo clerkUserId salvo
    if (professional.clerkUserId) {
      try {
        const user = await client.users.getUser(professional.clerkUserId);
        const primaryEmail =
          user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)
            ?.emailAddress ||
          user.emailAddresses[0]?.emailAddress ||
          professional.email ||
          null;

        const clerkRole = (
          (user.publicMetadata as { role?: string } | undefined)?.role || ""
        )
          .toString()
          .trim()
          .toLowerCase();

        return NextResponse.json({
          configured: true,
          clerkUserId: user.id,
          email: primaryEmail,
          username: user.username || null,
          banned: Boolean(user.banned),
          lastSignInAt: user.lastSignInAt
            ? new Date(user.lastSignInAt).toISOString()
            : null,
          createdAt: user.createdAt
            ? new Date(user.createdAt).toISOString()
            : null,
          role: clerkRole || "professional",
          existingByEmail: false,
        });
      } catch (err: any) {
        // Se o usuário foi removido manualmente no Clerk (404), segue para checar por e-mail
        if (err?.status !== 404) {
          throw err;
        }
      }
    }

    // 2. Não há clerkUserId válido -> verifica se já existe uma conta no Clerk com o e-mail cadastrado
    let existingByEmail = false;
    let existingEmailMatch: string | null = null;

    if (professional.email) {
      try {
        const list = await client.users.getUserList({
          emailAddress: [professional.email.trim().toLowerCase()],
        });
        if (list.data && list.data.length > 0) {
          existingByEmail = true;
          existingEmailMatch =
            list.data[0].emailAddresses[0]?.emailAddress || professional.email;
        }
      } catch (err) {
        console.warn("[Clerk] Falha ao consultar e-mail existente:", err);
      }
    }

    return NextResponse.json({
      configured: false,
      clerkUserId: null,
      email: existingEmailMatch || professional.email || null,
      username: null,
      banned: false,
      lastSignInAt: null,
      createdAt: null,
      role: null,
      existingByEmail,
    });
  } catch (error: any) {
    console.error("Erro no GET /api/professionals/[id]/clerk-account:", error);
    return NextResponse.json(
      {
        error: extractClerkErrorMessage(
          error,
          "Erro ao consultar status da conta no Clerk"
        ),
      },
      { status: 500 }
    );
  }
}

// POST /api/professionals/[id]/clerk-account
// Cria (ou vincula se já existir) a conta do profissional no Clerk a partir do e-mail
export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { id } = await context.params;
    const professional = await db.professional.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        cpf: true,
        clerkUserId: true,
      },
    });

    if (!professional) {
      return NextResponse.json(
        { error: "Profissional não encontrado" },
        { status: 404 }
      );
    }

    const email = (professional.email || "").trim().toLowerCase();
    if (!email) {
      return NextResponse.json(
        {
          error:
            "O profissional precisa ter um e-mail cadastrado antes de criar a conta no Clerk.",
        },
        { status: 400 }
      );
    }

    const client = await clerkClient();

    // 1. Verifica se o clerkUserId salvo já existe no Clerk
    if (professional.clerkUserId) {
      try {
        const existing = await client.users.getUser(professional.clerkUserId);
        return NextResponse.json({
          status: "already_configured",
          clerkUserId: existing.id,
          email:
            existing.emailAddresses[0]?.emailAddress || professional.email,
          username: existing.username || null,
          temporaryPassword: null,
          message: "Este profissional já possui uma conta configurada no Clerk.",
        });
      } catch (err: any) {
        if (err?.status !== 404) throw err;
      }
    }

    // 2. Procura conta existente no Clerk pelo e-mail
    let matchedUser: Awaited<ReturnType<typeof client.users.getUser>> | null =
      null;
    const byEmail = await client.users.getUserList({
      emailAddress: [email],
    });
    if (byEmail.data && byEmail.data.length > 0) {
      matchedUser = byEmail.data[0];
    }

    const adminName = await getClerkUserName();
    const now = getBRTDate();

    if (matchedUser) {
      // Garante role="professional" se não for admin (nunca rebaixa um admin)
      const currentRole = (
        (matchedUser.publicMetadata as { role?: string } | undefined)?.role ||
        ""
      )
        .toString()
        .trim()
        .toLowerCase();

      if (currentRole !== "admin" && currentRole !== "professional") {
        await client.users.updateUserMetadata(matchedUser.id, {
          publicMetadata: {
            ...(matchedUser.publicMetadata || {}),
            role: "professional",
          },
        });
      }

      await db.professional.update({
        where: { id: professional.id },
        data: {
          clerkUserId: matchedUser.id,
          updated_at: now,
          ...(adminName ? { updated_by: adminName } : {}),
        },
      });

      return NextResponse.json(
        {
          status: "linked",
          clerkUserId: matchedUser.id,
          email:
            matchedUser.emailAddresses[0]?.emailAddress || professional.email,
          username: matchedUser.username || null,
          temporaryPassword: null,
          message:
            "Conta existente encontrada no Clerk pelo e-mail e vinculada ao profissional.",
        },
        { status: 200 }
      );
    }

    // 3. Cria uma nova conta no Clerk a partir do e-mail (1º e 2º nome)
    const nameParts = (professional.name || "").trim().split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || "Profissional";
    const lastName = nameParts.length > 1 ? nameParts[1] : undefined;

    const cleanCpf = (professional.cpf || "").replace(/\D/g, "");
    let targetUsername: string | undefined = cleanCpf
      ? `user_${cleanCpf}`
      : undefined;

    if (targetUsername) {
      const byUsername = await client.users.getUserList({
        username: [targetUsername],
      });
      if (byUsername.data && byUsername.data.length > 0) {
        targetUsername = undefined;
      }
    }

    const temporaryPassword = generateTempPassword();

    const createdUser = await client.users.createUser({
      emailAddress: [email],
      firstName,
      lastName,
      ...(targetUsername ? { username: targetUsername } : {}),
      password: temporaryPassword,
      publicMetadata: { role: "professional" },
    });

    await db.professional.update({
      where: { id: professional.id },
      data: {
        clerkUserId: createdUser.id,
        updated_at: now,
        ...(adminName ? { updated_by: adminName } : {}),
      },
    });

    const emailResult = await sendProfessionalWelcomeEmail({
      professionalName: professional.name,
      email,
      temporaryPassword,
    });

    return NextResponse.json(
      {
        status: "created",
        clerkUserId: createdUser.id,
        email,
        username: createdUser.username || null,
        temporaryPassword,
        welcomeEmailSent: emailResult.sent,
        welcomeEmailError: emailResult.error || null,
        message: emailResult.sent
          ? "Conta criada no Clerk e e-mail de acesso enviado ao profissional."
          : "Conta criada no Clerk e vinculada (não foi possível enviar o e-mail de boas-vindas).",
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erro no POST /api/professionals/[id]/clerk-account:", error);
    return NextResponse.json(
      {
        error: extractClerkErrorMessage(
          error,
          "Erro ao criar conta do profissional no Clerk"
        ),
      },
      { status: 500 }
    );
  }
}

// PATCH /api/professionals/[id]/clerk-account
// Redefine a senha do usuário no Clerk gerando uma nova senha temporária segura
export async function PATCH(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { id } = await context.params;
    const professional = await db.professional.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        clerkUserId: true,
      },
    });

    if (!professional) {
      return NextResponse.json(
        { error: "Profissional não encontrado" },
        { status: 404 }
      );
    }

    if (!professional.clerkUserId) {
      return NextResponse.json(
        {
          error:
            "Este profissional ainda não possui uma conta vinculada no Clerk. Crie a conta primeiro.",
        },
        { status: 400 }
      );
    }

    const client = await clerkClient();
    const temporaryPassword = generateTempPassword();

    const updatedUser = await client.users.updateUser(
      professional.clerkUserId,
      {
        password: temporaryPassword,
      }
    );

    const primaryEmail =
      updatedUser.emailAddresses.find(
        (e) => e.id === updatedUser.primaryEmailAddressId
      )?.emailAddress ||
      updatedUser.emailAddresses[0]?.emailAddress ||
      professional.email ||
      null;

    return NextResponse.json(
      {
        success: true,
        clerkUserId: updatedUser.id,
        email: primaryEmail,
        temporaryPassword,
        message: "Senha redefinida no Clerk com sucesso.",
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error(
      "Erro no PATCH /api/professionals/[id]/clerk-account:",
      error
    );
    return NextResponse.json(
      {
        error: extractClerkErrorMessage(
          error,
          "Erro ao redefinir a senha no Clerk"
        ),
      },
      { status: 500 }
    );
  }
}
