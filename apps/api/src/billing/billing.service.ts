import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import Stripe from "stripe";
import { loadEnv } from "../config/env.js";
import { AdminPrismaService } from "../prisma/prisma.service.js";

const env = loadEnv();

@Injectable()
export class BillingService {
  constructor(private readonly admin: AdminPrismaService) {}

  get configured(): boolean {
    return Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID);
  }

  private stripe(): Stripe {
    if (!env.STRIPE_SECRET_KEY) {
      throw new ServiceUnavailableException("Stripe is not configured on this server");
    }
    return new Stripe(env.STRIPE_SECRET_KEY);
  }

  async subscription(tenantId: string) {
    const tenant = await this.admin.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { plan: true, stripeCustomerId: true, slug: true },
    });
    return { ...tenant, configured: this.configured };
  }

  async checkout(tenantId: string, email: string, name: string) {
    if (!env.STRIPE_PRICE_ID) {
      throw new ServiceUnavailableException("Set STRIPE_PRICE_ID to enable subscriptions");
    }
    const stripe = this.stripe();
    const tenant = await this.admin.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    let customerId = tenant.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email,
        name,
        metadata: { tenantId },
      });
      customerId = customer.id;
      await this.admin.tenant.update({
        where: { id: tenantId },
        data: { stripeCustomerId: customerId },
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: env.STRIPE_PRICE_ID, quantity: 1 }],
      client_reference_id: tenantId,
      metadata: { tenantId },
      success_url: `${env.CORS_ORIGIN}/app/settings/billing?success=1`,
      cancel_url: `${env.CORS_ORIGIN}/app/settings/billing?canceled=1`,
    });
    return { url: session.url };
  }

  async portal(tenantId: string) {
    const tenant = await this.admin.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    if (!tenant.stripeCustomerId) {
      throw new ServiceUnavailableException("No billing account exists for this workspace yet");
    }
    const session = await this.stripe().billingPortal.sessions.create({
      customer: tenant.stripeCustomerId,
      return_url: `${env.CORS_ORIGIN}/app/settings/billing`,
    });
    return { url: session.url };
  }

  async handleWebhook(rawBody: Buffer, signature: string): Promise<{ received: boolean }> {
    if (!env.STRIPE_WEBHOOK_SECRET) {
      throw new ServiceUnavailableException("Stripe webhook secret is not configured");
    }
    const event = this.stripe().webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const tenantId = session.metadata?.tenantId ?? session.client_reference_id;
      if (tenantId) {
        await this.admin.tenant.update({
          where: { id: tenantId },
          data: {
            plan: "pro",
            ...(typeof session.customer === "string" ? { stripeCustomerId: session.customer } : {}),
          },
        });
      }
    }

    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId =
        typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
      const active = subscription.status === "active" || subscription.status === "trialing";
      await this.admin.tenant.updateMany({
        where: { stripeCustomerId: customerId },
        data: { plan: active ? "pro" : "free" },
      });
    }

    return { received: true };
  }
}
