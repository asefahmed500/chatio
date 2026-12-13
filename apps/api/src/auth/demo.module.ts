import { Module } from "@nestjs/common";
import { DemoCredentialsService } from "./demo-credentials.service.js";

@Module({ providers: [DemoCredentialsService], exports: [DemoCredentialsService] })
export class DemoModule {}
