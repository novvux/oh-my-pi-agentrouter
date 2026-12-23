import { describe, expect, test } from "bun:test";
import { getEnvApiKey } from "@oh-my-pi/pi-ai/env-api-key";
import { getOAuthProviders } from "@oh-my-pi/pi-ai/registry/oauth";
import { getBundledModels } from "@oh-my-pi/pi-catalog/models";
import { DEFAULT_MODEL_PER_PROVIDER, PROVIDER_DESCRIPTORS } from "@oh-my-pi/pi-catalog/provider-models/descriptors";
import { agentRouterModelManagerOptions } from "@oh-my-pi/pi-catalog/provider-models/openai-compat";
import { normalizeAgentRouterBaseUrl } from "@oh-my-pi/pi-catalog/wire/agentrouter";
import { discoverById, listFetch, restoreEnvAfterEach } from "./helpers/ucatalog2";

restoreEnvAfterEach("AGENTROUTER_API_KEY", "AGENTROUTER_BASE_URL");

describe("AgentRouter provider support", () => {
	test("registers env key, descriptor, default model, bundled seed, and login provider", () => {
		Bun.env.AGENTROUTER_API_KEY = "sk-agentrouter-test";
		expect(getEnvApiKey("agentrouter")).toBe("sk-agentrouter-test");
		expect(PROVIDER_DESCRIPTORS.find(item => item.providerId === "agentrouter")).toMatchObject({
			defaultModel: "claude-opus-5",
			dynamicModelsAuthoritative: true,
		});
		expect(DEFAULT_MODEL_PER_PROVIDER.agentrouter).toBe("claude-opus-5");
		const bundled = getBundledModels("agentrouter");
		expect(bundled.map(model => model.id).sort()).toEqual([
			"claude-opus-4-8",
			"claude-opus-5",
			"deepseek-v4-flash",
			"glm-5.3",
			"gpt-5.6-sol",
			"gpt-6-astra",
		]);
		for (const model of bundled) {
			expect(model).toMatchObject({ api: "openai-completions", baseUrl: "https://agentrouter.org/v1" });
		}
		expect(getOAuthProviders().find(item => item.id === "agentrouter")?.name).toBe("AgentRouter");
	});

	test("maps bare /v1/models rows onto the documented seed capabilities", async () => {
		const { fetch, calls } = listFetch([
			{ id: "claude-opus-5", object: "model" },
			{ id: "deepseek-v4-flash", object: "model" },
			{ id: "glm-5.3", object: "model" },
			{ id: "new-model", object: "model" },
		]);
		const options = agentRouterModelManagerOptions({ apiKey: "sk-agentrouter-test", fetch });
		expect(options.dynamicModelsAuthoritative).toBe(true);
		const models = await discoverById(options);

		expect(calls).toMatchObject([
			{ url: "https://agentrouter.org/v1/models", authorization: "Bearer sk-agentrouter-test" },
		]);
		const sent = new Headers(calls[0]?.init?.headers);
		expect(sent.get("Originator")).toBe("codex_cli_rs");
		expect(sent.get("Version")).toBe("0.101.0");
		expect(sent.get("User-Agent")).toContain("codex_cli_rs/");
		// The gateway's roster carries ids only, so seeded rows must keep the
		// documented limits, modalities, and zero-quota cost.
		expect(models.get("claude-opus-5")).toMatchObject({
			name: "Claude Opus 5",
			api: "openai-completions",
			provider: "agentrouter",
			reasoning: true,
			input: ["text", "image"],
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
			contextWindow: 1000000,
			maxTokens: 128000,
		});
		expect(models.get("deepseek-v4-flash")).toMatchObject({
			name: "DeepSeek V4 Flash",
			reasoning: true,
			contextWindow: 1048576,
			maxTokens: 393216,
		});
		expect(models.get("glm-5.3")).toMatchObject({ input: ["text"], contextWindow: 1000000, maxTokens: 131072 });
		// Rows the gateway adds ahead of the documented roster still surface with
		// conservative defaults instead of being dropped.
		expect(models.get("new-model")).toMatchObject({
			name: "new-model",
			contextWindow: null,
			maxTokens: null,
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
		});
	});

	test("normalizes the base URL and honors AGENTROUTER_BASE_URL", async () => {
		Bun.env.AGENTROUTER_BASE_URL = "https://gateway.example.test/";
		const viaEnv = listFetch([]);
		await agentRouterModelManagerOptions({ apiKey: "k", fetch: viaEnv.fetch }).fetchDynamicModels?.();
		expect(viaEnv.calls[0]?.url).toBe("https://gateway.example.test/v1/models");

		delete Bun.env.AGENTROUTER_BASE_URL;
		const direct = listFetch([]);
		await agentRouterModelManagerOptions({
			apiKey: "k",
			baseUrl: "https://agentrouter.org",
			fetch: direct.fetch,
		}).fetchDynamicModels?.();
		expect(direct.calls[0]?.url).toBe("https://agentrouter.org/v1/models");
		expect(normalizeAgentRouterBaseUrl()).toBe("https://agentrouter.org/v1");
	});
});
