import nodemailer from "nodemailer";
import { SITE_CONTACT } from "@/lib/site-contact";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPortalBaseUrl(): string {
  const envUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    "https://www.visionmedpe.com.br";
  return envUrl.replace(/\/+$/, "");
}

export interface SendWelcomeEmailParams {
  professionalName: string;
  email: string;
  temporaryPassword?: string | null;
}

export interface SendWelcomeEmailResult {
  sent: boolean;
  error?: string;
}

/**
 * Envia e-mail personalizado de boas-vindas ao profissional com o link de acesso
 * ao Portal VisionMED e credenciais iniciais via Google Workspace SMTP.
 * Nunca lança erro — retorna `{ sent, error }` para não interromper o fluxo do Clerk.
 */
export async function sendProfessionalWelcomeEmail({
  professionalName,
  email,
  temporaryPassword,
}: SendWelcomeEmailParams): Promise<SendWelcomeEmailResult> {
  const recipient = (email || "").trim().toLowerCase();
  if (!recipient || !recipient.includes("@")) {
    return { sent: false, error: "E-mail do profissional inválido." };
  }

  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_APP_PASSWORD?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (!smtpUser || !smtpPass) {
    console.warn(
      "[Email] SMTP_USER ou SMTP_APP_PASSWORD não configurado. E-mail de boas-vindas não enviado."
    );
    return { sent: false, error: "SMTP não configurado no servidor." };
  }

  const portalBaseUrl = getPortalBaseUrl();
  const loginUrl = `${portalBaseUrl}/sign-in?redirect_url=/professional`;
  const firstName =
    (professionalName || "Profissional").trim().split(/\s+/)[0] || "Profissional";

  const safeFirstName = escapeHtml(firstName);
  const safeFullName = escapeHtml(professionalName || firstName);
  const safeEmail = escapeHtml(recipient);
  const safePassword = temporaryPassword ? escapeHtml(temporaryPassword) : null;
  const safeLoginUrl = escapeHtml(loginUrl);
  const safeSupportEmail = escapeHtml(SITE_CONTACT.email);
  const safeWhatsappDisplay = escapeHtml(SITE_CONTACT.whatsappDisplay);

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Bem-vindo(a) à VisionMED</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f7f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111c18;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f7f6;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;border:1px solid #dfe6e2;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td style="background-color:#059669;padding:28px 32px;text-align:left;">
                <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#d1fae5;">
                  Portal do Profissional
                </p>
                <h1 style="margin:6px 0 0;font-size:22px;font-weight:700;color:#ffffff;line-height:1.3;">
                  Bem-vindo(a) à VisionMED
                </h1>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 16px;font-size:16px;font-weight:600;color:#111c18;">
                  Olá, ${safeFirstName}!
                </p>
                <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#475550;">
                  Seu acesso ao <strong>Portal do Profissional VisionMED</strong> foi criado com sucesso. Por lá você acompanha sua produção mensal, suas notas fiscais emitidas, avisos de repasse e mantém seus dados sempre atualizados.
                </p>
                <p style="margin:0 0 22px;font-size:14px;line-height:1.65;color:#475550;">
                  No seu <strong>primeiro acesso</strong>, faremos um rápido cadastro inicial em 4 etapas (dados pessoais, endereço, conta bancária/PIX e envio de documentos em PDF) para liberar seu painel completo.
                </p>

                <!-- Credenciais -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f6f8f7;border:1px solid #dfe6e2;border-radius:12px;margin-bottom:24px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#059669;">
                        Seus dados de acesso
                      </p>
                      <p style="margin:0 0 6px;font-size:13px;color:#5a6b64;">
                        <strong style="color:#111c18;">E-mail:</strong> ${safeEmail}
                      </p>
                      ${
                        safePassword
                          ? `<p style="margin:0;font-size:13px;color:#5a6b64;">
                        <strong style="color:#111c18;">Senha temporária:</strong>
                        <span style="display:inline-block;padding:2px 8px;margin-left:4px;background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;color:#065f46;font-weight:700;letter-spacing:0.03em;">${safePassword}</span>
                      </p>`
                          : ""
                      }
                    </td>
                  </tr>
                </table>

                <!-- CTA Button -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
                  <tr>
                    <td align="center">
                      <a href="${safeLoginUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#059669;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:14px 28px;border-radius:12px;">
                        Acessar o Portal VisionMED
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#64748b;">
                  Caso o botão não funcione, copie e cole o link abaixo no seu navegador:
                </p>
                <p style="margin:0 0 20px;font-size:12px;word-break:break-all;">
                  <a href="${safeLoginUrl}" style="color:#059669;text-decoration:underline;">${safeLoginUrl}</a>
                </p>

                ${
                  safePassword
                    ? `<p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                  Por segurança, recomendamos alterar sua senha temporária após o primeiro acesso clicando no seu perfil no canto superior direito.
                </p>`
                    : ""
                }
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding:20px 32px;background-color:#f6f8f7;border-top:1px solid #dfe6e2;">
                <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#111c18;">
                  VisionMED — Contabilidade para Profissionais da Saúde
                </p>
                <p style="margin:0;font-size:11px;color:#5a6b64;line-height:1.5;">
                  Dúvidas? Fale conosco pelo WhatsApp ${safeWhatsappDisplay} ou pelo e-mail ${safeSupportEmail}.
                </p>
                <p style="margin:8px 0 0;font-size:10px;color:#94a3b8;">
                  E-mail enviado para ${safeFullName} (${safeEmail}).
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();

  const text = [
    `Olá, ${firstName}!`,
    "",
    "Seu acesso ao Portal do Profissional VisionMED foi criado com sucesso.",
    "No seu primeiro acesso, complete o cadastro inicial em 4 etapas (dados pessoais, endereço, conta bancária/PIX e envio de documentos em PDF) para liberar seu painel.",
    "",
    "Seus dados de acesso:",
    `- Portal: ${loginUrl}`,
    `- E-mail: ${recipient}`,
    ...(temporaryPassword ? [`- Senha temporária: ${temporaryPassword}`] : []),
    "",
    "Em caso de dúvidas, entre em contato pelo WhatsApp " +
      SITE_CONTACT.whatsappDisplay +
      " ou e-mail " +
      SITE_CONTACT.email +
      ".",
    "",
    "Equipe VisionMED",
  ].join("\n");

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: `"VisionMED" <${smtpUser}>`,
      to: recipient,
      replyTo: SITE_CONTACT.email,
      subject: "Bem-vindo(a) à VisionMED — Seu acesso ao Portal do Profissional",
      text,
      html,
    });

    return { sent: true };
  } catch (err: any) {
    console.error("[Email] Erro ao enviar e-mail de boas-vindas:", err);
    return {
      sent: false,
      error: err?.message || "Falha ao enviar e-mail via SMTP.",
    };
  }
}
