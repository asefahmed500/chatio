import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { loadEnv } from "../config/env.js";
import type { JwtClaims } from "./jwt-claims.js";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: loadEnv().JWT_SECRET,
    });
  }

  async validate(payload: JwtClaims): Promise<JwtClaims> {
    if (payload.type !== "access") {
      throw new Error("Invalid token type");
    }
    return payload;
  }
}
