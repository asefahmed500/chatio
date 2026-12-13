import { Controller, Get } from "@nestjs/common";

@Controller()
export class ApiRootController {
  @Get()
  info() {
    return {
      service: "ChatIO API",
      version: "0.1.0",
      docs: "/api/health",
      endpoints: {
        auth: "/api/auth/login",
        inbox: "/api/conversations",
        mcp: "/mcp",
        publicApi: "/api/public/v1/conversations",
      },
    };
  }
}
