import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { ImapFlow } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import { AdminPrismaService } from "../prisma/prisma.service.js";
import { InboundService, type InboundPayload } from "../integrations/inbound.service.js";
import { MailerService } from "./mailer.service.js";

/** Polls IMAP inboxes and feeds mail into the shared intake pipeline. */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private polling = false;

  constructor(
    private readonly admin: AdminPrismaService,
    private readonly mailer: MailerService,
    private readonly inbound: InboundService
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async poll(): Promise<void> {
    if (this.polling) return;
    this.polling = true;
    try {
      const tenants = await this.admin.tenant.findMany({ select: { id: true } });
      for (const tenant of tenants) {
        try {
          await this.pollTenant(tenant.id);
        } catch (error) {
          this.logger.warn(
            `IMAP poll failed for ${tenant.id}: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    } finally {
      this.polling = false;
    }
  }

  private async pollTenant(tenantId: string): Promise<void> {
    const config = await this.mailer.config(tenantId);
    if (!config?.imap?.host || !config.address) return;
    const imap = config.imap;
    const client = new ImapFlow({
      host: imap.host,
      port: Number(imap.port ?? 993),
      secure: Boolean(imap.tls ?? true),
      auth: { user: imap.user, pass: imap.pass },
      logger: false,
    });
    await client.connect();
    const lock = await client.getMailboxLock("INBOX");
    try {
      for await (const item of client.fetch("1:*", { uid: true, source: true })) {
        if (!item.source) continue;
        try {
          const parsed = (await simpleParser(item.source as never)) as ParsedMail;
          const from = parsed.from?.value[0];
          const payload: InboundPayload = {
            subject: parsed.subject ?? "(no subject)",
            body: parsed.text ?? (typeof parsed.html === "string" ? parsed.html : "") ?? "",
            contactName: from?.name || from?.address || "Unknown sender",
            contactEmail: from?.address,
            messageId: parsed.messageId ?? undefined,
            inReplyTo: parsed.inReplyTo ?? undefined,
            references: Array.isArray(parsed.references)
              ? parsed.references
              : parsed.references
                ? [parsed.references]
                : [],
            channel: "EMAIL",
            attachments: await this.storeAttachments(parsed.attachments ?? []),
          };
          await this.inbound.ingest(tenantId, payload);
        } catch (error) {
          this.logger.warn(`Could not import an email: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    } finally {
      lock.release();
      await client.logout();
    }
  }

  private async storeAttachments(
    attachments: Array<{ filename?: string; content: Buffer; contentType?: string }>
  ): Promise<Array<{ name: string; url: string; size: number; mimeType: string }>> {
    if (!attachments.length) return [];
    const directory = path.join(process.cwd(), "uploads");
    await mkdir(directory, { recursive: true });
    const stored: Array<{ name: string; url: string; size: number; mimeType: string }> = [];
    for (const attachment of attachments.slice(0, 20)) {
      const name = `${randomUUID()}-${(attachment.filename ?? "attachment").replace(/[^\w.-]/g, "_")}`;
      await writeFile(path.join(directory, name), attachment.content);
      stored.push({
        name: attachment.filename ?? "attachment",
        url: `/uploads/${name}`,
        size: attachment.content.length,
        mimeType: attachment.contentType ?? "application/octet-stream",
      });
    }
    return stored;
  }
}
