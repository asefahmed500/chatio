import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { CurrentUser, Roles } from "../common/decorators.js";
import { JwtAuthGuard } from "../common/guards.js";
import type { JwtClaims } from "../auth/jwt-claims.js";
import { CatalogService } from "./catalog.service.js";

const KINDS = ["contacts", "tags", "macros", "articles"] as const;
type PluralKind = (typeof KINDS)[number];
const singular = (kind: PluralKind) => kind.slice(0, -1) as "contact" | "tag" | "macro" | "article";

@Controller("catalog")
@UseGuards(JwtAuthGuard)
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get(":kind")
  list(
    @CurrentUser() user: JwtClaims,
    @Param("kind") kind: PluralKind,
    @Query("search") search?: string
  ) {
    return this.catalog.list(user.tenantId, singular(kind), search);
  }

  @Get(":kind/:id")
  get(@CurrentUser() user: JwtClaims, @Param("kind") kind: PluralKind, @Param("id") id: string) {
    return this.catalog.get(user.tenantId, singular(kind), id);
  }

  @Post(":kind")
  create(@CurrentUser() user: JwtClaims, @Param("kind") kind: PluralKind, @Body() body: Record<string, unknown>) {
    return this.catalog.create(user.tenantId, singular(kind), body);
  }

  @Patch(":kind/:id")
  update(
    @CurrentUser() user: JwtClaims,
    @Param("kind") kind: PluralKind,
    @Param("id") id: string,
    @Body() body: Record<string, unknown>
  ) {
    if (kind === "articles" && body.status === "PUBLISHED") body.publishedAt = new Date().toISOString();
    return this.catalog.update(user.tenantId, singular(kind), id, body);
  }

  @Delete(":kind/:id")
  @Roles("OWNER", "ADMIN")
  remove(@CurrentUser() user: JwtClaims, @Param("kind") kind: PluralKind, @Param("id") id: string) {
    return this.catalog.remove(user.tenantId, singular(kind), id);
  }
}
