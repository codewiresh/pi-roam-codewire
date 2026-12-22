import { type Problem } from "@earendil-works/pi-roam/v1";

export function problemOf(error: unknown): Problem {
	if (error instanceof Error) {
		return { message: error.message || "Unexpected Codewire error" };
	}
	return { message: String(error || "Unexpected Codewire error") };
}
