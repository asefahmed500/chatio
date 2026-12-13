import { Module } from "@nestjs/common";
import { RulesEngine } from "./rules.engine.js";

@Module({ providers: [RulesEngine], exports: [RulesEngine] })
export class AutomationModule {}
