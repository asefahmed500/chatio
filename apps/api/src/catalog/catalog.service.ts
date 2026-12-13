import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantContext } from "../prisma/tenant-context.js";

type Kind = "contact" | "tag" | "macro" | "article";

const orderBy: Record<Kind, Record<string, "asc" | "desc">> = {
  contact: { name: "asc" },
  tag: { name: "asc" },
  macro: { name: "asc" },
  article: { updatedAt: "desc" },
};

@Injectable()
export class CatalogService {
  constructor(private readonly ctx: TenantContext) {}

  list(tenantId: string, kind: Kind, search?: string) {
    return this.ctx.run(tenantId, (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (search && kind === "contact") {
        where.OR = [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ];
      }
      if (search && kind === "article") {
        where.OR = [
          { title: { contains: search, mode: "insensitive" } },
          { body: { contains: search, mode: "insensitive" } },
        ];
      }
      return (tx[kind] as unknown as {
        findMany: (args: unknown) => Promise<unknown[]>;
      }).findMany({ where, orderBy: orderBy[kind], take: 200 });
    });
  }

  get(tenantId: string, kind: Kind, id: string) {
    return this.ctx.run(tenantId, async (tx) => {
      const row = await (tx[kind] as unknown as {
        findFirst: (args: unknown) => Promise<unknown>;
      }).findFirst({ where: { id, tenantId } });
      if (!row) throw new NotFoundException("Record not found");
      return row;
    });
  }

  create(tenantId: string, kind: Kind, data: Record<string, unknown>) {
    return this.ctx.run(tenantId, (tx) =>
      (tx[kind] as unknown as { create: (args: unknown) => Promise<unknown> }).create({
        data: { ...data, tenantId },
      })
    );
  }

  update(tenantId: string, kind: Kind, id: string, data: Record<string, unknown>) {
    return this.ctx.run(tenantId, (tx) =>
      (tx[kind] as unknown as { update: (args: unknown) => Promise<unknown> }).update({
        where: { id },
        data,
      })
    );
  }

  remove(tenantId: string, kind: Kind, id: string) {
    return this.ctx.run(tenantId, (tx) =>
      (tx[kind] as unknown as { delete: (args: unknown) => Promise<unknown> }).delete({ where: { id } })
    );
  }

  /** Renders a saved reply with conversation/contact/agent placeholders. */
  renderMacro(template: string, vars: Record<string, string>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => vars[key] ?? `{{${key}}}`);
  }
}
