import { env } from "cloudflare:workers";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: "sqlite", schema }),
	emailAndPassword: {
		enabled: true,
	},
	socialProviders: {
		google: {
			clientId: env.GOOGLE_CLIENT_ID,
			clientSecret: env.GOOGLE_CLIENT_SECRET,
		},
	},
	rateLimit: {
		// Better Auth only enables this by default when NODE_ENV is "production",
		// and Workers don't set NODE_ENV, so turn it on explicitly for builds.
		enabled: import.meta.env.PROD,
		// The default in-memory counters are per isolate on Workers. Keep them
		// in D1 (the `rate_limit` table) so every isolate sees the same count.
		storage: "database",
	},
	advanced: {
		ipAddress: {
			// Set by Cloudflare to the real client IP; clients can't override it.
			ipAddressHeaders: ["cf-connecting-ip"],
		},
	},
	// Must be the last plugin so cookies set by auth.api calls reach the response.
	plugins: [tanstackStartCookies()],
});

export type Session = typeof auth.$Infer.Session;
