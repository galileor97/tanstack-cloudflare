import handler from "@tanstack/react-start/server-entry";

export type RequestContext = {
	env: Env;
	waitUntil: (promise: Promise<unknown>) => void;
	passThroughOnException: () => void;
};
declare module "@tanstack/react-start" {
	interface Register {
		server: {
			requestContext: RequestContext;
		};
	}
}

// Sent on every response from the Worker (pages, server functions, API routes).
// Files in /public are served by Cloudflare before the Worker runs; their
// headers are in public/_headers.
const securityHeaders: Record<string, string> = {
	// Not a full CSP: SSR emits inline scripts, so restricting `script-src`
	// needs per-request nonces. These directives block framing (clickjacking),
	// <base> hijacking and plugins without affecting scripts.
	"Content-Security-Policy":
		"frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
	"X-Frame-Options": "DENY",
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"Strict-Transport-Security": "max-age=31536000; includeSubDomains",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function withSecurityHeaders(response: Response) {
	// Responses from fetch() have immutable headers, so copy before editing.
	const secured = new Response(response.body, response);
	for (const [name, value] of Object.entries(securityHeaders)) {
		// A route that sets one of these itself keeps its own value.
		if (!secured.headers.has(name)) secured.headers.set(name, value);
	}
	return secured;
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext) {
		const response = await handler.fetch(request, {
			context: {
				env,
				waitUntil: ctx.waitUntil.bind(ctx),
				passThroughOnException: ctx.passThroughOnException.bind(ctx),
			},
		});
		return withSecurityHeaders(response);
	},
};
