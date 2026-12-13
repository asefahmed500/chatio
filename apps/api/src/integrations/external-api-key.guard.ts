import { Injectable, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { ApiKeysService } from "./api-keys.service.js";

@Injectable()
export class ExternalApiKeyGuard implements CanActivate {
  constructor(private readonly keys: ApiKeysService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      apiKey?: unknown;
    }>();
    const token =
      request.headers.authorization?.replace(/^Bearer\s+/i, "") ?? request.headers["x-api-key"];
    if (!token) return false;
    request.apiKey = await this.keys.resolve(token);
    return true;
  }
}
