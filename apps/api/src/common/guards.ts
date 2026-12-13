import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthGuard } from "@nestjs/passport";
import type { Role } from "@supportinbox/shared";
import type { JwtClaims } from "../auth/jwt-claims.js";

export const ROLES_KEY = "roles";
export const SCOPES_KEY = "apiScopes";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  handleRequest<TUser = JwtClaims>(err: unknown, user: TUser | false): TUser {
    if (err || !user) {
      throw new UnauthorizedException("Sign in to continue");
    }
    return user;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<{ user?: JwtClaims }>();
    if (!request.user || !required.includes(request.user.role)) {
      throw new ForbiddenException("You do not have permission to do that");
    }
    return true;
  }
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const required = Reflect.getMetadata(SCOPES_KEY, context.getHandler()) as string[] | undefined;
    const request = context.switchToHttp().getRequest<{ apiKey?: { scopes: string[] } }>();
    if (!request.apiKey) {
      throw new UnauthorizedException("A valid API key is required");
    }
    if (required?.length && !required.every((scope) => request.apiKey?.scopes.includes(scope))) {
      throw new ForbiddenException("API key is missing a required scope");
    }
    return true;
  }
}
