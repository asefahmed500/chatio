import { applyDecorators, createParamDecorator, type ExecutionContext, SetMetadata, UseGuards } from "@nestjs/common";
import type { Role } from "@supportinbox/shared";
import { JwtAuthGuard, RolesGuard, ROLES_KEY, SCOPES_KEY } from "./guards.js";
import type { JwtClaims } from "../auth/jwt-claims.js";

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): JwtClaims => {
    const request = context.switchToHttp().getRequest<{ user: JwtClaims }>();
    return request.user;
  }
);

export const Roles = (...roles: Role[]) =>
  applyDecorators(SetMetadata(ROLES_KEY, roles), UseGuards(JwtAuthGuard, RolesGuard));
export const RequiresScopes = (...scopes: string[]) => SetMetadata(SCOPES_KEY, scopes);
