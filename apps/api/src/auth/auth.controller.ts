import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from "@supportinbox/shared";
import { ZodPipe } from "../common/zod.pipe.js";
import { CurrentUser } from "../common/decorators.js";
import { JwtAuthGuard } from "../common/guards.js";
import { AuthService } from "./auth.service.js";
import { DemoCredentialsService } from "./demo-credentials.service.js";
import type { JwtClaims } from "./jwt-claims.js";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly demo: DemoCredentialsService
  ) {}

  @Get("demo-credentials")
  demoCredentials() {
    return this.demo.list();
  }

  @Post("demo-credentials/seed")
  seedDemoCredentials() {
    return this.demo.seedAll();
  }

  @Post("register")
  register(@Body(new ZodPipe(registerSchema)) body: RegisterInput) {
    return this.auth.register(body);
  }

  @Post("login")
  login(@Body(new ZodPipe(loginSchema)) body: LoginInput) {
    return this.auth.login(body);
  }

  @Post("refresh")
  refresh(@Req() request: { body?: { refreshToken?: string } }) {
    return this.auth.refresh(request.body?.refreshToken ?? "");
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: JwtClaims) {
    return this.auth.me(user);
  }
}
