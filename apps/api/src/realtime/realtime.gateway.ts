import { Injectable, Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import { loadEnv } from "../config/env.js";
import type { JwtClaims } from "../auth/jwt-claims.js";

interface SocketData extends JwtClaims {
  watching: Set<string>;
}

@WebSocketGateway({ cors: { origin: loadEnv().CORS_ORIGIN, credentials: true } })
@Injectable()
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  private readonly server!: Server;

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ??
        client.handshake.headers.authorization?.replace("Bearer ", "");
      if (!token) throw new Error("missing token");
      const claims = await this.jwt.verifyAsync<JwtClaims>(token, { secret: loadEnv().JWT_SECRET });
      if (claims.type !== "access") throw new Error("wrong token type");

      const data = client.data as SocketData;
      Object.assign(data, claims, { watching: new Set<string>() });
      await client.join(`tenant:${claims.tenantId}`);
      await client.join(`user:${claims.sub}`);
    } catch {
      this.logger.warn("Rejected socket with invalid credentials");
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const data = client.data as Partial<SocketData>;
    for (const conversationId of data.watching ?? []) {
      await client.leave(`conv:${conversationId}`);
      this.server
        .to(`conv:${conversationId}`)
        .emit("presence:leave", { conversationId, userId: data.sub });
    }
  }

  @SubscribeMessage("conversation:watch")
  async onWatch(client: Socket, conversationId: string): Promise<void> {
    await this.watch(client, conversationId);
  }

  @SubscribeMessage("conversation:unwatch")
  async onUnwatch(client: Socket, conversationId: string): Promise<void> {
    await this.unwatch(client, conversationId);
  }

  @SubscribeMessage("conversation:typing")
  onTyping(client: Socket, payload: { conversationId: string; isTyping: boolean }): void {
    this.typing(client, payload.conversationId, payload.isTyping);
  }

  async watch(client: Socket, conversationId: string): Promise<void> {
    const data = client.data as SocketData;
    if (!data?.tenantId) return;
    data.watching.add(conversationId);
    await client.join(`conv:${conversationId}`);
    this.server.to(`conv:${conversationId}`).emit("presence:join", {
      conversationId,
      userId: data.sub,
      name: data.email,
    });
  }

  async unwatch(client: Socket, conversationId: string): Promise<void> {
    const data = client.data as SocketData;
    data.watching?.delete(conversationId);
    await client.leave(`conv:${conversationId}`);
    this.server.to(`conv:${conversationId}`).emit("presence:leave", {
      conversationId,
      userId: data.sub,
    });
  }

  typing(client: Socket, conversationId: string, isTyping: boolean): void {
    const data = client.data as SocketData;
    if (!data?.tenantId) return;
    client.to(`conv:${conversationId}`).emit("presence:typing", {
      conversationId,
      userId: data.sub,
      isTyping,
    });
  }

  emitToTenant(tenantId: string, event: string, payload: unknown): void {
    this.server?.to(`tenant:${tenantId}`).emit(event, payload);
  }

  emitToUser(tenantId: string, userId: string, event: string, payload: unknown): void {
    this.server?.to(`user:${userId}`).in(`tenant:${tenantId}`).emit(event, payload);
  }
}
