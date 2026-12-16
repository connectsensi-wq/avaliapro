import { NextResponse } from "next/server";
import crypto from "crypto";
import db from "@/lib/db";
import { clerkClient } from "@clerk/nextjs/server";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";
import { sendProfessionalWelcomeEmail } from "@/lib/email/professional-welcome";

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(8);
  let randomPart = "";
  for (let i = 0; i < 8; i++) {
    randomPart += chars[bytes[i] % chars.length];
  }
  return `Vm#${randomPart}!9`;
}


// GET /api/professionals
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId é obrigatório" },
        { status: 400 }
      );
    }

    const professionals = await db.professional.findMany({
      where: { companyId },
      include: {
        specialty: true,
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(professionals, { status: 200 });
  } catch (error) {
    console.error("Erro ao buscar profissionais:", error);
    return NextResponse.json(
      { error: "Erro ao buscar profissionais" },
      { status: 500 }
    );
  }
}

// POST /api/professionals
export async function POST(req: Request) {
  try {
    const data = await req.json();

    if (!data.companyId) {
      return NextResponse.json(
        { error: "companyId é obrigatório" },
        { status: 400 }
      );
    }

    // Converter datas
    if (data.birthday) {
      data.birthday = new Date(data.birthday);
    } else {
      data.birthday = null;
    }
    if (data.certificate_valid_from) {
      data.certificate_valid_from = new Date(data.certificate_valid_from);
    } else {
      data.certificate_valid_from = null;
    }
    if (data.certificate_valid_to) {
      data.certificate_valid_to = new Date(data.certificate_valid_to);
    } else {
      data.certificate_valid_to = null;
    }

    // Sanitiza strings vazias para null
    if (!data.specialtyId) data.specialtyId = null;
    if (!data.account_type) data.account_type = null;
    if (!data.pix_key_type) data.pix_key_type = null;
    if (!data.address_type) data.address_type = null;
    if (!data.state) data.state = null;
    if (data.phone !== undefined) {
      const cleanPhone = String(data.phone || "").replace(/\D/g, "");
      data.phone = cleanPhone || null;
    }
    if (data.cep !== undefined) {
      const cleanCep = String(data.cep || "").replace(/\D/g, "");
      data.cep = cleanCep || null;
    }
    if (data.admin_fee_percentage !== undefined) {
      data.admin_fee_percentage = parseFloat(data.admin_fee_percentage) || 0;
    }

    // Auto-gera código sequencial se não informado no cadastro prévio
    if (!data.code || String(data.code).trim() === "") {
      const existingCodes = await db.professional.findMany({
        where: { companyId: data.companyId },
        select: { code: true },
      });
      const maxCode = existingCodes.reduce((max, item) => {
        const num = parseInt(String(item.code || "").replace(/\D/g, ""), 10);
        return Number.isFinite(num) && num > max ? num : max;
      }, 0);
      data.code = String(maxCode + 1);
    } else {
      data.code = String(data.code).trim();
    }

    const cleanCpf = (data.cpf || "").replace(/\D/g, "");
    const targetUsername = cleanCpf ? `user_${cleanCpf}` : undefined;

    // 🔹 Consultar Clerk primeiramente por username e por e-mail antes de tentar criar novo usuário
    let clerkUserId: string | null = null;
    let createdNewClerkUser = false;
    let createdTempPassword: string | null = null;
    try {
      const client = await clerkClient();

      // 1. Consulta por username no Clerk
      if (targetUsername) {
        try {
          const userListByUsername = await client.users.getUserList({
            username: [targetUsername],
          });
          if (userListByUsername.data && userListByUsername.data.length > 0) {
            clerkUserId = userListByUsername.data[0].id;
            console.log(`[Clerk] Usuário existente encontrado por username (${targetUsername}): ${clerkUserId}`);
          }
        } catch (err) {
          console.warn("[Clerk] Erro ao buscar por username:", err);
        }
      }

      // 2. Se não encontrou por username e foi informado e-mail, consulta por e-mail no Clerk
      if (!clerkUserId && data.email) {
        try {
          const userListByEmail = await client.users.getUserList({
            emailAddress: [data.email],
          });
          if (userListByEmail.data && userListByEmail.data.length > 0) {
            clerkUserId = userListByEmail.data[0].id;
            console.log(`[Clerk] Usuário existente encontrado por e-mail (${data.email}): ${clerkUserId}`);
          }
        } catch (err) {
          console.warn("[Clerk] Erro ao buscar por email:", err);
        }
      }

      // 3. Se não existe no Clerk, cria o novo usuário (1º e 2º nome)
      if (!clerkUserId) {
        const names = (data.name || "").trim().split(/\s+/).filter(Boolean);
        const firstName = names[0] || "Profissional";
        const lastName = names.length > 1 ? names[1] : undefined;
        const tempPassword = generateTempPassword();

        try {
          const user = await client.users.createUser({
            emailAddress: data.email ? [data.email] : undefined,
            firstName,
            ...(lastName ? { lastName } : {}),
            ...(targetUsername ? { username: targetUsername } : {}),
            password: tempPassword,
            publicMetadata: { role: "professional" },
          });
          clerkUserId = user.id;
          createdNewClerkUser = true;
          createdTempPassword = tempPassword;
          console.log(`[Clerk] Novo usuário criado com sucesso: ${clerkUserId}`);
        } catch (createErr: any) {
          console.warn("[Clerk] Aviso ao tentar criar usuário:", createErr?.message || createErr);

          // Caso de fallback: se já existia com e-mail ou username
          if (data.email) {
            const retryUsers = await client.users.getUserList({ emailAddress: [data.email] });
            if (retryUsers.data && retryUsers.data.length > 0) {
              clerkUserId = retryUsers.data[0].id;
            }
          }
        }
      }
    } catch (clerkErr) {
      console.warn("Aviso ao interagir com o Clerk:", clerkErr);
    }

    const userName = await getClerkUserName();
    const now = getBRTDate();

    // 🔹 Criar profissional no banco de dados com clerkUserId vinculado
    // Novos cadastros iniciam com onboarding_completed = false para o profissional completar no 1º acesso
    const professional = await db.professional.create({
      data: {
        ...data,
        clerkUserId: clerkUserId,
        onboarding_completed:
          typeof data.onboarding_completed === "boolean"
            ? data.onboarding_completed
            : false,
        created_at: now,
        updated_at: now,
        ...(userName ? { created_by: userName, updated_by: userName } : {}),
      },
      include: { specialty: true },
    });

    // Envia e-mail personalizado de boas-vindas se uma nova conta Clerk foi criada
    if (createdNewClerkUser && data.email) {
      await sendProfessionalWelcomeEmail({
        professionalName: professional.name,
        email: data.email,
        temporaryPassword: createdTempPassword,
      });
    }

    return NextResponse.json(professional, { status: 201 });
  } catch (error) {
    console.error("Erro no POST /professionals:", error);
    return NextResponse.json(
      { error: "Erro ao criar profissional" },
      { status: 500 }
    );
  }
}
