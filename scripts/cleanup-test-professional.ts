import "dotenv/config";
import db from "../lib/db";

const TEST_EMAIL = "dr.teste.visionmed@example.com";
const TEST_PROF_CODE = "999999";
const TEST_INVOICE_PREFIX = "99990";

async function main() {
  const invoices = await db.invoice.findMany({
    where: { invoice_number: { startsWith: TEST_INVOICE_PREFIX } },
    select: { id: true },
  });
  if (invoices.length > 0) {
    const ids = invoices.map((i) => i.id);
    await db.accountsPayable.deleteMany({ where: { invoice_id: { in: ids } } });
    await db.accountsReceivable.deleteMany({ where: { invoice_id: { in: ids } } });
    await db.invoiceServiceItem.deleteMany({ where: { invoice_id: { in: ids } } });
    await db.invoice.deleteMany({ where: { id: { in: ids } } });
  }

  const testProfs = await db.professional.findMany({
    where: { OR: [{ code: TEST_PROF_CODE }, { email: TEST_EMAIL }] },
    select: { id: true, clerkUserId: true },
  });

  for (const p of testProfs) {
    await db.professionalNotification.deleteMany({ where: { professional_id: p.id } });
    await db.professional.delete({ where: { id: p.id } });

    if (p.clerkUserId && process.env.CLERK_SECRET_KEY) {
      await fetch(`https://api.clerk.com/v1/users/${p.clerkUserId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` },
      }).catch(() => {});
    }
  }

  console.log("✅ Usuário e dados simulados de teste removidos com sucesso!");
}

main()
  .catch((err) => {
    console.error("Erro:", err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
