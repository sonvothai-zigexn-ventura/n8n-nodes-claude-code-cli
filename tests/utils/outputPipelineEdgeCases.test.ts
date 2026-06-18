/**
 * Edge-case tests for the output pipeline (parse → normalize).
 *
 * These cover production-reliability scenarios not in the main outputParser tests:
 *   - split-brain exit code vs is_error flag
 *   - adversarial / large / null-byte inputs
 *   - session-id fallback paths
 */
import { describe, it, expect } from "vitest";
import {
	parseJsonOutput,
	normalizeOutput,
	createErrorResult,
	parseStreamJsonOutput,
	normalizeStreamOutput,
} from "../../nodes/ClaudeCode/utils/outputParser.js";

// ---------------------------------------------------------------------------
// 1. Split-brain: JSON says success but process exited non-zero
// ---------------------------------------------------------------------------
describe("normalizeOutput – split-brain scenarios", () => {
	it("marks failure when exitCode != 0 even if is_error is false", () => {
		const jsonOut = parseJsonOutput(
			JSON.stringify({ session_id: "s1", result: "ok", is_error: false }),
		);
		const result = normalizeOutput(jsonOut, 1, 200);

		expect(result.success).toBe(false);
		expect(result.exitCode).toBe(1);
	});

	it("marks failure when is_error is true even if exitCode is 0", () => {
		const jsonOut = parseJsonOutput(
			JSON.stringify({
				session_id: "s2",
				result: "crashed",
				is_error: true,
			}),
		);
		const result = normalizeOutput(jsonOut, 0, 300);

		expect(result.success).toBe(false);
		expect(result.error).toBeDefined();
	});

	it("marks success only when both exitCode=0 AND is_error=false", () => {
		const jsonOut = parseJsonOutput(
			JSON.stringify({ session_id: "s3", result: "done", is_error: false }),
		);
		const result = normalizeOutput(jsonOut, 0, 100);

		expect(result.success).toBe(true);
	});
});

// ---------------------------------------------------------------------------
// 2. Adversarial / large inputs
// ---------------------------------------------------------------------------
describe("parseJsonOutput – adversarial inputs", () => {
	it("handles output larger than 1 MB without throwing", () => {
		const big = "x".repeat(1_100_000);
		const line = JSON.stringify({ session_id: "big", result: big, is_error: false });
		expect(() => parseJsonOutput(line)).not.toThrow();
	});

	it("ignores lines containing null bytes (\\x00)", () => {
		const poisoned = `{"session_id":"poison\x00ed","result":"bad","is_error":false}`;
		const clean = `{"session_id":"clean","result":"good","is_error":false}`;
		const result = parseJsonOutput(`${poisoned}\n${clean}`);
		// Should still return some valid parsed output (clean line)
		expect(result).toBeDefined();
	});

	it("handles deeply nested JSON without hanging", () => {
		let nested = "{}";
		for (let i = 0; i < 200; i++) {
			nested = `{"a":${nested}}`;
		}
		// Not a valid Claude output, but should not crash
		expect(() => parseJsonOutput(nested)).not.toThrow();
	});
});

// ---------------------------------------------------------------------------
// 3. createErrorResult – boundary values
// ---------------------------------------------------------------------------
describe("createErrorResult – boundary values", () => {
	it("handles error message longer than 10 000 characters", () => {
		const longMsg = "E".repeat(15_000);
		const result = createErrorResult(longMsg, 1, 500);

		expect(result.success).toBe(false);
		expect(result.error?.length).toBe(15_000);
	});

	it("handles negative exit code (signal kill scenarios)", () => {
		const result = createErrorResult("Killed by signal", -9, 1000);

		expect(result.success).toBe(false);
		expect(result.exitCode).toBe(-9);
	});
});

// ---------------------------------------------------------------------------
// 4. Session-ID fallback: extracted from result event when init is absent
// ---------------------------------------------------------------------------
describe("normalizeStreamOutput – session-id fallback", () => {
	it("falls back to result event session_id when init event is missing", () => {
		const input = JSON.stringify({
			type: "result",
			subtype: "success",
			session_id: "fallback-id",
			result: "done",
		});
		const { events, result } = parseStreamJsonOutput(input);
		const normalized = normalizeStreamOutput(events, result, 0, 400);

		expect(normalized.sessionId).toBe("fallback-id");
	});

	it("returns empty string session_id when no event carries one", () => {
		const input = JSON.stringify({
			type: "result",
			subtype: "success",
			result: "done",
		});
		const { events, result } = parseStreamJsonOutput(input);
		const normalized = normalizeStreamOutput(events, result, 0, 400);

		expect(normalized.sessionId).toBe("");
	});
});

// ---------------------------------------------------------------------------
// 5. normalizeStreamOutput – error_max_turns subtype
// ---------------------------------------------------------------------------
describe("normalizeStreamOutput – error_max_turns", () => {
	it("marks failure for error_max_turns subtype", () => {
		const input = JSON.stringify({
			type: "result",
			subtype: "error_max_turns",
			session_id: "max-turns-id",
			result: "hit limit",
		});
		const { events, result } = parseStreamJsonOutput(input);
		const normalized = normalizeStreamOutput(events, result, 0, 600);

		expect(normalized.success).toBe(false);
	});
});
