import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { SITE_CONTACT } from "@/lib/site-contact";

// Rate-limit simples em memória por IP (máx. 5 envios a cada 15 minutos)
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const rateLimitStore = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitStore.get(ip) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateLimitStore.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimitStore.set(ip, timestamps);
  return false;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: Request) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    if (isRateLimited(ip)) {
      return NextResponse.json(
        {
          error:
            "Muitas tentativas em pouco tempo. Aguarde alguns minutos ou fale pelo WhatsApp.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim();
    const phone = String(body?.phone || "").trim();
    const specialty = String(body?.specialty || "").trim();
    const message = String(body?.message || "").trim();
    const website = String(body?.website || "").trim(); // honeypot anti-spam
    const turnstileToken = String(body?.turnstileToken || "").trim();
    const humanVerified = Boolean(body?.humanVerified);
    const startedAt = Number(body?.startedAt || 0);

    // Silenciosamente aceita bots que preencheram o campo oculto
    if (website) {
      return NextResponse.json({ ok: true, sent: true });
    }

    // Bloqueia submissões instantâneas (< 2s) típicas de bots automatizados
    if (startedAt > 0 && Date.now() - startedAt < 2000) {
      return NextResponse.json(
        { error: "Verificação de segurança falhou. Tente novamente." },
        { status: 400 }
      );
    }

    // Validação Cloudflare Turnstile (quando configurado no servidor)
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY?.trim() || "";
    if (turnstileSecret) {
      if (!turnstileToken) {
        return NextResponse.json(
          { error: "Conclua a verificação 'Não sou um robô' antes de enviar." },
          { status: 400 }
        );
      }

      const verifyRes = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            secret: turnstileSecret,
            response: turnstileToken,
            ...(ip !== "unknown" ? { remoteip: ip } : {}),
          }),
        }
      );

      const verifyData = (await verifyRes.json().catch(() => ({}))) as {
        success?: boolean;
      };

      if (!verifyData.success) {
        return NextResponse.json(
          {
            error:
              "Falha na verificação anti-robô. Atualize a verificação e tente novamente.",
          },
          { status: 400 }
        );
      }
    } else if (!humanVerified) {
      return NextResponse.json(
        { error: "Marque a caixa 'Não sou um robô' antes de enviar." },
        { status: 400 }
      );
    }

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Preencha nome, e-mail e mensagem." },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Informe um endereço de e-mail válido." },
        { status: 400 }
      );
    }

    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_APP_PASSWORD;
    const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const toEmail =
      process.env.CONTACT_TO_EMAIL || smtpUser || SITE_CONTACT.email;

    if (!smtpUser || !smtpPass) {
      return NextResponse.json(
        {
          ok: false,
          notConfigured: true,
          error:
            "O envio automático por e-mail ainda não está configurado no servidor (SMTP_USER / SMTP_APP_PASSWORD). Você pode enviar diretamente pelo WhatsApp.",
        },
        { status: 503 }
      );
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safePhone = escapeHtml(phone || "Não informado");
    const safeSpecialty = escapeHtml(specialty || "Não informada");
    const safeMessage = escapeHtml(message).replace(/\n/g, "<br />");

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #047857; margin-bottom: 16px;">Novo contato pelo site VisionMED</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #64748b; width: 130px;"><strong>Nome:</strong></td><td style="padding: 8px 0;">${safeName}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b;"><strong>E-mail:</strong></td><td style="padding: 8px 0;">${safeEmail}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b;"><strong>WhatsApp:</strong></td><td style="padding: 8px 0;">${safePhone}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b;"><strong>Especialidade:</strong></td><td style="padding: 8px 0;">${safeSpecialty}</td></tr>
        </table>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; font-size: 14px; line-height: 1.6;">
          <strong style="display: block; margin-bottom: 8px; color: #334155;">Mensagem:</strong>
          ${safeMessage}
        </div>
      </div>
    `;

    const text = [
      `Novo contato pelo site VisionMED`,
      `Nome: ${name}`,
      `E-mail: ${email}`,
      `WhatsApp: ${phone || "Não informado"}`,
      `Especialidade: ${specialty || "Não informada"}`,
      ``,
      `Mensagem:`,
      message,
    ].join("\n");

    await transporter.sendMail({
      from: `"Site VisionMED" <${smtpUser}>`,
      to: toEmail,
      replyTo: `"${name}" <${email}>`,
      subject: `[Site VisionMED] Novo contato de ${name}`,
      text,
      html,
    });

    return NextResponse.json({ ok: true, sent: true });
  } catch (error: any) {
    console.error("[Contact API] Erro SMTP Google Workspace:", error);
    return NextResponse.json(
      {
        error:
          "Não foi possível enviar o e-mail no momento. Tente novamente ou fale pelo WhatsApp.",
      },
      { status: 502 }
    );
  }
}
