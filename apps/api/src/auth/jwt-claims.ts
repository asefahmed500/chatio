import type { Role } from "@chatio/shared";

export interface JwtClaims {
  sub: string;
  tenantId: string;
  role: Role;
  email: string;
  type: "access" | "refresh";
  iat?: number;
  exp?: number;
}
