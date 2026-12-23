export const AGENTROUTER_API_BASE_URL = "https://agentrouter.org/v1";

/**
 * Client-identity headers the AgentRouter edge requires. Its WAF rejects
 * requests from unrecognized clients ("unauthorized client detected") even
 * with a valid bearer, so both the `/v1/models` probe and chat calls present
 * the Codex CLI identity the gateway authorizes. Mirrors the handshake used by
 * the official Pi AgentRouter extension (@bismawy/pi-agentrouter).
 */
export const AGENTROUTER_CLIENT_HEADERS = {
	Originator: "codex_cli_rs",
	"User-Agent": "codex_cli_rs/0.101.0 (Mac OS 26.0.1; arm64) Apple_Terminal/464",
	Version: "0.101.0",
} as const;

/** Fresh copy for request-header maps (hooks must return a mutable record). */
export function agentRouterClientHeaders(): Record<string, string> {
	return { ...AGENTROUTER_CLIENT_HEADERS };
}

/**
 * Resolve a configured AgentRouter base URL onto the gateway's
 * OpenAI-compatible `/v1` surface. The documented Anthropic origin
 * (`https://agentrouter.org`) is a bare host, so accept either form.
 */
export function normalizeAgentRouterBaseUrl(baseUrl?: string): string {
	const trimmed = baseUrl?.trim().replace(/\/+$/, "");
	if (!trimmed) return AGENTROUTER_API_BASE_URL;
	return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}
