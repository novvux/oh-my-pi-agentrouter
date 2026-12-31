// Regression: AgentRouter's `stream_options.include_usage` metering path stalls for
// tens of seconds and emits a single empty usage-only chunk, so OMP waited and then
// retried empty stops instead of receiving the model's SSE delta stream.
import { describe, expect, it } from "bun:test";
import type { Model } from "@oh-my-pi/pi-ai/types";
import { capturePayload, gpt4oMini } from "./helpers/tai8";
import { compiledSeed } from "../../catalog/test/helpers/ucatalog2";

describe("AgentRouter Chat Completions wire", () => {
	it("omits stream_options.include_usage while leaving standard OpenAI hosts unchanged", async () => {
		const { models } = await compiledSeed("agentrouter", "openai-completions");
		const model = models.find(entry => entry.id === "claude-opus-5") as Model<"openai-completions"> | undefined;
		expect(model?.compat?.supportsUsageInStreaming).toBe(false);

		const payload = await capturePayload(model!);
		expect(payload.stream).toBe(true);
		expect(payload).not.toHaveProperty("stream_options");

		const standard = await capturePayload(gpt4oMini);
		expect(standard.stream_options).toEqual({ include_usage: true });
	});
});
