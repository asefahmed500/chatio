import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { AdminPrismaService } from "../prisma/prisma.service.js";
import { TenantContext } from "../prisma/tenant-context.js";

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  secure?: boolean;
}
export interface ImapConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  tls?: boolean;
}
export interface EmailConfig {
  address?: string;
  smtp?: SmtpConfig;
  imap?: ImapConfig;
  csatDelayHours?: number;
}

@Injectable()
export class MailerService {
  constructor(
    private readonly admin: AdminPrismaService,
    private readonly ctx: TenantContext
  ) {}

  async config(tenantId: string): Promise<EmailConfig | null> {
    const tenant = await this.admin.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    if (!tenant) return null;
    return ((tenant.settings as Record<string, unknown>).email as EmailConfig) ?? null;
  }

  async send(options: {
    tenantId: string;
    to: string;
    subject: string;
    text: string;
    messageId: string;
    inReplyTo?: string;
    references?: string[];
  }): Promise<boolean> {
    const config = await this.config(options.tenantId);
    if (!config?.smtp?.host || !config.address) return false;
    const { smtp } = config;
    const transport = nodemailer.createTransport({
      host: smtp.host,
      port: Number(smtp.port ?? 587),
      secure: Boolean(smtp.secure),
      auth: { user: smtp.user, pass: smtp.pass },
    });
    await transport.sendMail({
      from: config.address,
      to: options.to,
      subject: options.subject,
      text: options.text,
      messageId: options.messageId,
      headers: {
        ...(options.inReplyTo ? { "In-Reply-To": options.inReplyTo } : {}),
        ...(options.references?.length ? { References: options.references.join(" ") } : {}),
      },
    });
    transport.close();
    return true;
  }

  /** Agent reply → threaded outbound email, with our Message-ID stored on the message. */
  async sendReply(
    tenantId: string,
    messageId: string,
    conversationId: string,
    recipient: string,
    subject: string,
    reference: string,
    body: string
  ): Promise<void> {
    const config = await this.config(tenantId);
    if (!config?.smtp?.host || !recipient) return;

    const previous = await this.ctx.run(tenantId, (tx) =>
      tx.message.findFirst({
        where: {
          tenantId,
          conversationId,
          authorType: "AGENT",
          isInternal: false,
          externalMessageId: { not: null },
        },
        orderBy: { createdAt: "desc" },
        select: { externalMessageId: true },
      })
    );
    const domain = config.address?.split("@")[1] ?? "chatio.local";
    const ownMessageId = `<${randomUUID()}@${domain}>`;
    const references = previous?.externalMessageId ? [previous.externalMessageId] : [];

    const sent = await this.send({
      tenantId,
      to: recipient,
      subject: `#${reference} — ${subject}`,
      text: body,
      messageId: ownMessageId,
      inReplyTo: previous?.externalMessageId ?? undefined,
      references,
    });
    if (!sent) return;

    await this.ctx.run(tenantId, (tx) =>
      tx.message.update({ where: { id: messageId, tenantId }, data: { externalMessageId: ownMessageId } })
    );
  }
}
