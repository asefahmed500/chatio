import { Injectable } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client.js";
import type { TenantTx } from "../prisma/tenant-context.js";

interface Condition {
  field: "channel" | "priority" | "subject" | "body" | "contactEmail" | "contactCompany";
  op: "eq" | "neq" | "contains" | "in";
  value: string | string[];
}

interface RuleAction {
  type: "set_priority" | "set_status" | "add_tag" | "assign_team" | "set_sla";
  value: string;
}

interface RuleResult {
  priority?: string;
  status?: string;
  tagIds?: string[];
  teamId?: string;
  slaPolicyId?: string;
  applied: string[];
}

function matches(condition: Condition, ctx: Record<string, string>): boolean {
  const actual = ctx[condition.field]?.toLowerCase() ?? "";
  const expected = Array.isArray(condition.value)
    ? condition.value.map((v) => v.toLowerCase())
    : String(condition.value).toLowerCase();
  switch (condition.op) {
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "contains":
      return actual.includes(String(expected));
    case "in":
      return Array.isArray(expected) && expected.includes(actual);
    default:
      return false;
  }
}

@Injectable()
export class RulesEngine {
  /** Runs ordered, deterministic rules. No rule may veto another; later rules win on scalar fields. */
  async apply(
    tx: TenantTx,
    tenantId: string,
    trigger: "conversation.created" | "message.created" | "conversation.updated",
    ctx: Record<string, string>
  ): Promise<RuleResult> {
    const rules = await tx.automationRule.findMany({
      where: { tenantId, enabled: true, trigger },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    });

    const result: RuleResult = { applied: [] };
    for (const rule of rules) {
      const conditions = (rule.conditions ?? []) as unknown as Condition[];
      const ok = conditions.length > 0 && conditions.every((c) => matches(c, ctx));
      if (!ok) continue;

      for (const action of (rule.actions ?? []) as unknown as RuleAction[]) {
        switch (action.type) {
          case "set_priority":
            result.priority = action.value;
            break;
          case "set_status":
            result.status = action.value;
            break;
          case "add_tag": {
            const tag = await tx.tag.findFirst({ where: { tenantId, name: action.value } });
            if (tag) result.tagIds = [...(result.tagIds ?? []), tag.id];
            break;
          }
          case "assign_team": {
            const team = await tx.team.findFirst({ where: { tenantId, name: action.value } });
            if (team) result.teamId = team.id;
            break;
          }
          case "set_sla": {
            const policy = await tx.slaPolicy.findFirst({ where: { tenantId, name: action.value } });
            if (policy) result.slaPolicyId = policy.id;
            break;
          }
        }
      }
      result.applied.push(rule.id);
    }
    return result;
  }

  /** Creates the tenant's default routing rules on signup. */
  static defaultRules(): Prisma.AutomationRuleCreateManyTenantInput[] {
    return [
      {
        name: "Urgent keywords → high priority + bug tag",
        trigger: "conversation.created",
        order: 10,
        conditions: [{ field: "subject", op: "contains", value: "urgent" }] as unknown as Prisma.InputJsonValue,
        actions: [
          { type: "set_priority", value: "HIGH" },
          { type: "add_tag", value: "bug" },
        ] as unknown as Prisma.InputJsonValue,
      },
      {
        name: "Billing questions → billing tag",
        trigger: "conversation.created",
        order: 20,
        conditions: [{ field: "subject", op: "contains", value: "invoice" }] as unknown as Prisma.InputJsonValue,
        actions: [{ type: "add_tag", value: "billing" }] as unknown as Prisma.InputJsonValue,
      },
    ];
  }
}
