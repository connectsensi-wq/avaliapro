import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import db from "@/lib/db";
import { getBRTDate } from "@/lib/get-user-name";
import type { AccountType, AddressType, PixKeyType, State } from "@/lib/generated/prisma";

const VALID_STATES = new Set([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO",
]);

const VALID_ACCOUNT_TYPES = new Set(["corrente", "poupanca", "pagamento"]);
const VALID_PIX_TYPES = new Set(["cpf", "email", "phone", "random"]);
const VALID_ADDRESS_TYPES = new Set([
  "alameda", "avenida", "estrada", "loteamento", "praca",
  "quadra", "rodovia", "rua", "travessa",
]);

async function resolveProfessionalSession() {
  const { userId } = await auth();
  if (!userId) {
    return { userId: null, isProfessionalRole: false, professionals: [] };
  }

  const user = await currentUser();
  const role = (user?.publicMetadata as { role?: string } | undefined)?.role;
  const isProfessionalRole = role === "professional";

  if (!isProfessionalRole) {
    return { userId, isProfessionalRole: false, professionals: [] };
  }

  let professionals = await db.professional.findMany({
    where: { clerkUserId: userId },
    orderBy: { created_at: "asc" },
  });

  const clerkEmail = user?.emailAddresses?.[0]?.emailAddress?.trim().toLowerCase();
  if (professionals.length === 0 && clerkEmail) {
    const byEmail = await db.professional.findMany({
      where: { email: { equals: clerkEmail, mode: "insensitive" } },
      orderBy: { created_at: "asc" },
    });
    if (byEmail.length > 0) {
      await db.professional
        .updateMany({
          where: { id: { in: byEmail.map((p) => p.id) }, clerkUserId: null },
          data: { clerkUserId: userId },
        })
        .catch(() => {});
      professionals = byEmail;
    }
  }

  return { userId, isProfessionalRole, professionals };
}

export async function GET() {
  try {
    const { userId, isProfessionalRole, professionals } =
      await resolveProfessionalSession();

    if (!userId) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    if (!isProfessionalRole || professionals.length === 0) {
      return NextResponse.json({
        onboardingRequired: false,
        professional: null,
        specialties: [],
      });
    }

    const onboardingRequired = professionals.some((p) => !p.onboarding_completed);
    const primary = professionals.find((p) => !p.onboarding_completed) || professionals[0];

    const specialties = await db.specialty.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });

    return NextResponse.json({
      onboardingRequired,
      professional: {
        id: primary.id,
        name: primary.name,
        email: primary.email,
        cpf: primary.cpf,
        specialtyId: primary.specialtyId || "",
        registration_number: primary.registration_number || "",
        phone: (primary.phone || "").replace(/\D/g, ""),
        cep: (primary.cep || "").replace(/\D/g, ""),
        address_type: primary.address_type || "",
        street: primary.street || "",
        number: primary.number || "",
        complement: primary.complement || "",
        neighborhood: primary.neighborhood || "",
        city: primary.city || "",
        state: primary.state || "",
        bank: primary.bank || "",
        agency: primary.agency || "",
        account: primary.account || "",
        account_type: primary.account_type || "",
        pix_key_type: primary.pix_key_type || "",
        pix_key: primary.pix_key || "",
        doc_residence_key: primary.doc_residence_key || "",
        doc_cnh_key: primary.doc_cnh_key || "",
        doc_council_key: primary.doc_council_key || "",
      },
      specialties,
    });
  } catch (error) {
    console.error("GET /api/professional/onboarding error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar dados do onboarding." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { userId, isProfessionalRole, professionals } =
      await resolveProfessionalSession();

    if (!userId) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    if (!isProfessionalRole) {
      return NextResponse.json(
        { error: "Onboarding disponível apenas para usuários com perfil profissional." },
        { status: 403 }
      );
    }

    if (professionals.length === 0) {
      return NextResponse.json(
        { error: "Cadastro de profissional não encontrado para este usuário." },
        { status: 404 }
      );
    }

    const body = await req.json();

    // 1) Validação — Dados Pessoais
    const specialtyId = String(body.specialtyId || "").trim();
    const registrationNumber = String(body.registration_number || "").trim();
    const cleanPhone = String(body.phone || "").replace(/\D/g, "");

    if (!specialtyId) {
      return NextResponse.json(
        { error: "Selecione sua especialidade." },
        { status: 400 }
      );
    }
    const specialtyExists = await db.specialty.findUnique({
      where: { id: specialtyId },
      select: { id: true },
    });
    if (!specialtyExists) {
      return NextResponse.json(
        { error: "Especialidade inválida." },
        { status: 400 }
      );
    }
    if (!registrationNumber) {
      return NextResponse.json(
        { error: "Informe seu registro profissional." },
        { status: 400 }
      );
    }
    if (cleanPhone.length < 10 || cleanPhone.length > 11) {
      return NextResponse.json(
        { error: "Informe um telefone válido com DDD (10 ou 11 dígitos)." },
        { status: 400 }
      );
    }

    // 2) Validação — Endereço
    const cleanCep = String(body.cep || "").replace(/\D/g, "");
    const rawAddressType = String(body.address_type || "").trim();
    const addressType = VALID_ADDRESS_TYPES.has(rawAddressType)
      ? (rawAddressType as AddressType)
      : null;
    const street = String(body.street || "").trim();
    const number = String(body.number || "").trim();
    const complement = String(body.complement || "").trim() || null;
    const neighborhood = String(body.neighborhood || "").trim();
    const city = String(body.city || "").trim();
    const stateStr = String(body.state || "").trim().toUpperCase();

    if (cleanCep.length !== 8) {
      return NextResponse.json(
        { error: "Informe um CEP válido com 8 dígitos." },
        { status: 400 }
      );
    }
    if (!street || !number || !neighborhood || !city || !VALID_STATES.has(stateStr)) {
      return NextResponse.json(
        { error: "Preencha todos os campos obrigatórios de endereço." },
        { status: 400 }
      );
    }

    // 3) Validação — Dados Financeiros (Conta Bancária OU PIX, ou ambos)
    const bank = String(body.bank || "").trim();
    const agency = String(body.agency || "").trim();
    const account = String(body.account || "").trim();
    const rawAccountType = String(body.account_type || "").trim();
    const accountType = VALID_ACCOUNT_TYPES.has(rawAccountType)
      ? (rawAccountType as AccountType)
      : null;

    const rawPixType = String(body.pix_key_type || "").trim();
    const pixKeyType = VALID_PIX_TYPES.has(rawPixType)
      ? (rawPixType as PixKeyType)
      : null;
    const pixKey = String(body.pix_key || "").trim();

    const bankHasAny = Boolean(bank || agency || account || accountType);
    const bankComplete = Boolean(bank && agency && account && accountType);

    const pixHasAny = Boolean(pixKeyType || pixKey);
    const pixComplete = Boolean(pixKeyType && pixKey);

    if (!bankComplete && !pixComplete) {
      return NextResponse.json(
        {
          error:
            "Preencha os dados completos da Conta Bancária ou os dados completos do PIX (ou ambos).",
        },
        { status: 400 }
      );
    }

    if (bankHasAny && !bankComplete) {
      return NextResponse.json(
        {
          error:
            "Complete todos os campos da Conta Bancária (Banco, Agência, Conta e Tipo de Conta) ou deixe o bloco em branco.",
        },
        { status: 400 }
      );
    }

    if (pixHasAny && !pixComplete) {
      return NextResponse.json(
        {
          error:
            "Complete o Tipo de Chave e a Chave PIX, ou deixe o bloco PIX em branco.",
        },
        { status: 400 }
      );
    }

    // 4) Validação — Documentos obrigatórios (3 PDFs enviados ao GCS)
    const primaryProf = professionals[0];
    const allowedPrefix = `professionals/${primaryProf.id.replace(/[^a-zA-Z0-9_-]/g, "")}/`;
    const docResidenceKey = String(body.doc_residence_key || "").trim();
    const docCnhKey = String(body.doc_cnh_key || "").trim();
    const docCouncilKey = String(body.doc_council_key || "").trim();

    if (!docResidenceKey || !docCnhKey || !docCouncilKey) {
      return NextResponse.json(
        {
          error:
            "Envie todos os 3 documentos obrigatórios em PDF (Comprovante de Residência, CNH e Carteira do Conselho).",
        },
        { status: 400 }
      );
    }

    if (
      !docResidenceKey.startsWith(allowedPrefix) ||
      !docCnhKey.startsWith(allowedPrefix) ||
      !docCouncilKey.startsWith(allowedPrefix) ||
      docResidenceKey.includes("..") ||
      docCnhKey.includes("..") ||
      docCouncilKey.includes("..")
    ) {
      return NextResponse.json(
        { error: "Referência de documento inválida." },
        { status: 400 }
      );
    }

    const now = getBRTDate();
    const professionalIds = professionals.map((p) => p.id);

    // Atualiza somente os campos permitidos no onboarding (nunca taxa admin ou certificado)
    await db.professional.updateMany({
      where: { id: { in: professionalIds } },
      data: {
        specialtyId,
        registration_number: registrationNumber,
        phone: cleanPhone,
        cep: cleanCep,
        address_type: addressType,
        street,
        number,
        complement,
        neighborhood,
        city,
        state: stateStr as State,
        bank: bankComplete ? bank : null,
        agency: bankComplete ? agency : null,
        account: bankComplete ? account : null,
        account_type: bankComplete ? accountType : null,
        pix_key_type: pixComplete ? pixKeyType : null,
        pix_key: pixComplete ? pixKey : null,
        doc_residence_key: docResidenceKey,
        doc_cnh_key: docCnhKey,
        doc_council_key: docCouncilKey,
        onboarding_completed: true,
        updated_at: now,
      },
    });

    // Cria notificação para os administradores (nunca bloqueia a conclusão do onboarding)
    try {
      await db.adminNotification.createMany({
        data: professionals.map((p) => ({
          companyId: p.companyId,
          professional_id: p.id,
          type: "ONBOARDING_COMPLETED",
          title: "Onboarding concluído",
          message: `${p.name} finalizou o cadastro inicial no portal e enviou os documentos em PDF.`,
          created_at: now,
        })),
      });
    } catch (notifErr) {
      console.error("Erro ao criar notificação administrativa de onboarding:", notifErr);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/professional/onboarding error:", error);
    return NextResponse.json(
      { error: "Erro ao salvar seu cadastro. Tente novamente." },
      { status: 500 }
    );
  }
}
