import "dotenv/config";
import db from "../lib/db";

const TEST_EMAIL = "dr.teste.visionmed@example.com";
const TEST_USERNAME = "dr_teste_visionmed";
const TEST_PASSWORD = "VisionMed@2026!";
const TEST_PROF_CODE = "999999";
const TEST_PROF_CPF = "99988877766";
const TEST_INVOICE_PREFIX = "99990";

async function ensureClerkTestUser(): Promise<string> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    throw new Error("CLERK_SECRET_KEY não encontrado no ambiente.");
  }

  const headers = {
    Authorization: `Bearer ${secretKey}`,
    "Content-Type": "application/json",
  };

  // 1. Verifica se já existe por e-mail
  const searchRes = await fetch(
    `https://api.clerk.com/v1/users?email_address=${encodeURIComponent(TEST_EMAIL)}`,
    { headers }
  );
  const existing = await searchRes.json();
  if (Array.isArray(existing) && existing.length > 0) {
    const existingId = existing[0].id;
    // Garante senha e role = professional
    await fetch(`https://api.clerk.com/v1/users/${existingId}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        password: TEST_PASSWORD,
        skip_password_checks: true,
        public_metadata: { role: "professional" },
      }),
    });
    return existingId;
  }

  // 2. Cria novo usuário no Clerk
  const createRes = await fetch("https://api.clerk.com/v1/users", {
    method: "POST",
    headers,
    body: JSON.stringify({
      first_name: "Dr. Carlos",
      last_name: "Teste VisionMED",
      email_address: [TEST_EMAIL],
      username: TEST_USERNAME,
      password: TEST_PASSWORD,
      skip_password_checks: true,
      skip_password_requirement: false,
      public_metadata: { role: "professional" },
    }),
  });

  const created = await createRes.json();
  if (!createRes.ok) {
    throw new Error(
      `Erro ao criar usuário no Clerk: ${JSON.stringify(created)}`
    );
  }

  return created.id;
}

async function main() {
  const clerkUserId = await ensureClerkTestUser();
  console.log(`[Clerk] Usuário teste pronto: ${clerkUserId}`);

  // Usa a primeira empresa ativa + 2 clientes reais (ou cria clientes de teste se precisar)
  const company = await db.company.findFirst({
    where: { status: "active" },
    orderBy: { name: "asc" },
  });
  if (!company) throw new Error("Nenhuma empresa encontrada no banco.");

  const specialty = await db.specialty.findFirst({ orderBy: { name: "asc" } });
  const clients = await db.client.findMany({
    where: { companyId: company.id },
    take: 3,
    orderBy: { name: "asc" },
  });
  if (clients.length === 0) throw new Error("Nenhum cliente encontrado.");

  // Outro profissional para simular nota com rateio multi-profissional
  const otherProf = await db.professional.findFirst({
    where: {
      companyId: company.id,
      NOT: { code: TEST_PROF_CODE },
    },
  });

  // Cria ou reutiliza profissional de teste
  let testProf = await db.professional.findFirst({
    where: {
      companyId: company.id,
      OR: [{ clerkUserId }, { code: TEST_PROF_CODE }],
    },
  });

  if (!testProf) {
    testProf = await db.professional.create({
      data: {
        companyId: company.id,
        code: TEST_PROF_CODE,
        clerkUserId,
        name: "Dr. Carlos Eduardo (Teste)",
        cpf: TEST_PROF_CPF,
        registration_number: "CRM-PE 99999",
        specialtyId: specialty?.id || null,
        phone: "81999999999",
        email: TEST_EMAIL,
        admin_fee_percentage: 15,
        status: "active",
        created_by: "Script Teste",
      },
    });
  } else {
    testProf = await db.professional.update({
      where: { id: testProf.id },
      data: { clerkUserId, email: TEST_EMAIL, status: "active" },
    });
  }

  console.log(`[DB] Profissional teste: ${testProf.id} (${testProf.name})`);

  // Limpa notas simuladas anteriores deste teste (idempotente)
  const oldInvoices = await db.invoice.findMany({
    where: {
      companyId: company.id,
      invoice_number: { startsWith: TEST_INVOICE_PREFIX },
    },
    select: { id: true },
  });
  if (oldInvoices.length > 0) {
    const oldIds = oldInvoices.map((i) => i.id);
    await db.accountsPayable.deleteMany({ where: { invoice_id: { in: oldIds } } });
    await db.accountsReceivable.deleteMany({ where: { invoice_id: { in: oldIds } } });
    await db.invoiceServiceItem.deleteMany({ where: { invoice_id: { in: oldIds } } });
    await db.invoice.deleteMany({ where: { id: { in: oldIds } } });
  }
  await db.professionalNotification.deleteMany({
    where: { professional_id: testProf.id },
  });

  const year = new Date().getUTCFullYear();
  const simulatedSpecs = [
    { month: 0, day: 15, myVal: 4200, otherVal: 2800, paid: true, payDay: 25 },
    { month: 1, day: 12, myVal: 5600, otherVal: 0, paid: true, payDay: 24 },
    { month: 2, day: 18, myVal: 3900, otherVal: 3100, paid: true, payDay: 28 },
    { month: 3, day: 10, myVal: 6800, otherVal: 2200, paid: true, payDay: 22 },
    { month: 4, day: 14, myVal: 5100, otherVal: 0, paid: true, payDay: 26 },
    { month: 5, day: 20, myVal: 7400, otherVal: 3600, paid: true, payDay: 29 },
    { month: 6, day: 11, myVal: 6200, otherVal: 1800, paid: false, payDay: null },
    { month: 7, day: 19, myVal: 8500, otherVal: 4500, paid: false, payDay: null },
  ];

  const createdInvoices: { id: string; num: string; clientName: string; myVal: number; netVal: number; paid: boolean; payDate: Date | null }[] = [];

  for (let i = 0; i < simulatedSpecs.length; i++) {
    const spec = simulatedSpecs[i];
    const client = clients[i % clients.length];
    const invNum = `${TEST_INVOICE_PREFIX}${i + 1}`;
    const issueDate = new Date(Date.UTC(year, spec.month, spec.day, 12, 0, 0));
    const totalAmount = spec.myVal + (otherProf ? spec.otherVal : 0);
    const feePct = 15;
    const feeAmt = Math.round(spec.myVal * (feePct / 100) * 100) / 100;
    const netVal = Math.round((spec.myVal - feeAmt) * 100) / 100;

    const itemsToCreate: any[] = [
      {
        professional_id: testProf.id,
        professional_name: testProf.name,
        description: "Honorários médicos — produção simulada (TESTE)",
        service_value: spec.myVal,
        sequence: 1,
      },
    ];

    if (otherProf && spec.otherVal > 0) {
      itemsToCreate.push({
        professional_id: otherProf.id,
        professional_name: otherProf.name,
        description: "Honorários médicos — rateio simulado (TESTE)",
        service_value: spec.otherVal,
        sequence: 2,
      });
    }

    const invoice = await db.invoice.create({
      data: {
        companyId: company.id,
        client_id: client.id,
        invoice_number: invNum,
        issue_date: issueDate,
        operation_nature: "tributacao_no_municipio",
        service_code: "40101",
        service_location: "PE",
        base_amount: totalAmount,
        tax_rate: 2,
        iss_amount: Math.round(totalAmount * 0.02 * 100) / 100,
        total_amount: totalAmount,
        total_retentions: 0,
        status: "regular",
        fiscal_status: "authorized",
        observations: "REGISTRO SIMULADO PARA TESTE DO PORTAL DO PROFISSIONAL",
        created_by: "Script Teste",
        service_items: { create: itemsToCreate },
      },
    });

    const payDate = spec.paid && spec.payDay
      ? new Date(Date.UTC(year, spec.month, spec.payDay, 12, 0, 0))
      : null;

    await db.accountsPayable.create({
      data: {
        companyId: company.id,
        invoice_id: invoice.id,
        professional_id: testProf.id,
        document: invNum,
        description: `Repasse simulado NFS-e ${invNum}`,
        gross_amount: spec.myVal,
        admin_fee_percentage: feePct,
        admin_fee_amount: feeAmt,
        amount: netVal,
        due_date: issueDate,
        payment_date: payDate,
        status: spec.paid ? "paid" : "pending",
        ...(spec.paid && payDate
          ? {
              installments: {
                create: {
                  amount_paid: netVal,
                  discount: 0,
                  payment_date: payDate,
                  observations: "Repasse simulado (TESTE)",
                  created_by: "Script Teste",
                },
              },
            }
          : {}),
      },
    });

    createdInvoices.push({
      id: invoice.id,
      num: invNum,
      clientName: client.name,
      myVal: spec.myVal,
      netVal,
      paid: spec.paid,
      payDate,
    });
  }

  // Cria 4 mensagens simuladas (2 não lidas + 2 lidas)
  const latest = createdInvoices[createdInvoices.length - 1];
  const prevPaid = createdInvoices[5];
  const olderPaid = createdInvoices[4];

  await db.professionalNotification.createMany({
    data: [
      {
        professional_id: testProf.id,
        companyId: company.id,
        invoice_id: latest.id,
        type: "INVOICE_EMITTED",
        title: `NFS-e #${latest.num} emitida`,
        message: `NFS-e #${latest.num} emitida para ${latest.clientName}. Sua produção nesta nota: R$ ${latest.myVal.toFixed(2).replace(".", ",")}.`,
        read_at: null,
      },
      {
        professional_id: testProf.id,
        companyId: company.id,
        invoice_id: prevPaid.id,
        type: "PAYABLE_PAID",
        title: `Repasse realizado — NFS-e #${prevPaid.num}`,
        message: `Repasse de R$ ${prevPaid.netVal.toFixed(2).replace(".", ",")} referente à NFS-e #${prevPaid.num} (${prevPaid.clientName}) foi baixado.`,
        read_at: null,
      },
      {
        professional_id: testProf.id,
        companyId: company.id,
        invoice_id: prevPaid.id,
        type: "INVOICE_EMITTED",
        title: `NFS-e #${prevPaid.num} emitida`,
        message: `NFS-e #${prevPaid.num} emitida para ${prevPaid.clientName}. Sua produção nesta nota: R$ ${prevPaid.myVal.toFixed(2).replace(".", ",")}.`,
        read_at: new Date(),
      },
      {
        professional_id: testProf.id,
        companyId: company.id,
        invoice_id: olderPaid.id,
        type: "PAYABLE_PAID",
        title: `Repasse realizado — NFS-e #${olderPaid.num}`,
        message: `Repasse de R$ ${olderPaid.netVal.toFixed(2).replace(".", ",")} referente à NFS-e #${olderPaid.num} (${olderPaid.clientName}) foi baixado.`,
        read_at: new Date(),
      },
    ],
  });

  console.log("\n✅ USUÁRIO TEMPORÁRIO DE TESTE CRIADO COM SUCESSO!");
  console.log(`E-mail:   ${TEST_EMAIL}`);
  console.log(`Username: ${TEST_USERNAME}`);
  console.log(`Senha:    ${TEST_PASSWORD}`);
  console.log(`Notas simuladas: ${createdInvoices.length} (6 pagas, 2 em aberto)`);
  console.log(`Mensagens: 4 (2 não lidas, 2 lidas)`);
}

main()
  .catch((err) => {
    console.error("Erro:", err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
