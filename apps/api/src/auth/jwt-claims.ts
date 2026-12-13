import type { Role } from "@supportinbox/shared";

export interface JwtClaims {
  sub: string;
  tenantId: string;
  role: Role;
  email: string;
  type: "access" | "refresh";
  iat?: number;
  exp?: number;
}
