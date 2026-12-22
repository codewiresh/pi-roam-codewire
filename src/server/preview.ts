// `CodewirePreview` thing server: publishes a port via `cw ports` and builds live iframe URLs.

import type { Ctx, FacetHost, PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import {
	CodewirePreview,
	type CodewirePreviewId,
	type PreviewAccess,
	type PreviewDetails,
} from "../contract.ts";
import { CodewireAccess } from "./access.ts";
import { problemOf } from "./problems.ts";
import { CodewireStore } from "./store.ts";

export function normalizePreviewPath(raw: string | undefined): string {
	const trimmed = (raw ?? "").trim();
	if (!trimmed || trimmed === "/") return "/";
	return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function buildPreviewUrl(baseUrl: string, path: string): string {
	if (!baseUrl) return "";
	const normalized = normalizePreviewPath(path);
	try {
		return new URL(normalized, baseUrl).href;
	} catch {
		return baseUrl;
	}
}

export function servePreview(host: FacetHost<PiRoamPrincipal>): void {
	async function publishAndSave(
		thing: CodewirePreviewId,
		overrides: { path?: string; access?: PreviewAccess },
		ctx: Ctx,
	): Promise<PreviewDetails> {
		const store = await ctx.get(CodewireStore, {});
		const access = await ctx.get(CodewireAccess, {});
		const stored = await store.previews.get(thing, ctx);
		if (!stored || !stored.env || stored.port <= 0) {
			throw new Error("Codewire preview is not configured.");
		}
		const envRec = await store.envs.get(stored.env, ctx);
		const nextPath = normalizePreviewPath(overrides.path ?? stored.path);
		const nextAccess = overrides.access ?? stored.access;
		try {
			const mapped = await access.publishPort(
				{
					machine: stored.env,
					port: stored.port,
					label: `pi-p${stored.port}`,
					access: nextAccess,
				},
				ctx,
			);
			const next = {
				env: stored.env,
				port: stored.port,
				path: nextPath,
				access: mapped.access,
				url: mapped.url,
				problem: null,
			};
			await store.putPreview({ thing, value: next }, ctx);
			return {
				...next,
				envName: envRec?.envName ?? "",
				url: buildPreviewUrl(mapped.url, nextPath),
			};
		} catch (error) {
			const prob = problemOf(error);
			const next = {
				...stored,
				path: nextPath,
				access: nextAccess,
				problem: prob,
			};
			await store.putPreview({ thing, value: next }, ctx);
			return {
				...next,
				envName: envRec?.envName ?? "",
				url: buildPreviewUrl(next.url, nextPath),
			};
		}
	}

	thingServer(host, CodewirePreview, {
		making: async ({ thing, input }, ctx) => {
			const store = await ctx.get(CodewireStore, {});
			const access = input.access ?? store.account.value.config.defaultPreviewAccess;
			const path = normalizePreviewPath(input.path);
			// Accept either a CodewireEnvironment thing ID or a configured environment name (e.g. "sketch-vm").
			let resolvedEnv = input.env;
			const directRec = await store.envs.get(resolvedEnv, ctx);
			if (!directRec || !directRec.envName) {
				const configured = await store.listConfiguredEnvs({}, ctx);
				const byName = configured.find((e) => e.envName === resolvedEnv);
				if (byName) {
					resolvedEnv = byName.id;
				}
			}
			await store.putPreview(
				{
					thing: thing as CodewirePreviewId,
					value: {
						env: resolvedEnv,
						port: input.port,
						path,
						access,
						url: "",
						problem: null,
					},
				},
				ctx,
			);
			await publishAndSave(thing as CodewirePreviewId, { path, access }, ctx);
		},

		deleted: async (thing, ctx) => {
			const store = await ctx.get(CodewireStore, {});
			await store.deletePreview({ thing: thing as CodewirePreviewId }, ctx);
		},

		implement: ({ thing, self }) => {
			const id = thing as CodewirePreviewId;
			const store = self.get(CodewireStore, {});
			const stored = store.previews.at(id);
			return {
				details: () =>
					self.derive([stored], ([s]) => {
						const envId = s?.env ?? ("" as CodewirePreviewId);
						return {
							env: (s?.env ?? "") as typeof CodewirePreviewId extends never ? never : NonNullable<typeof s>["env"],
							envName: "",
							port: s?.port ?? 3000,
							path: s?.path ?? "/",
							access: s?.access ?? ("creator" as const),
							url: s ? buildPreviewUrl(s.url, s.path) : "",
							problem: s?.problem ?? null,
						};
					}),
				refresh: (_args, ctx) => publishAndSave(id, {}, ctx),
				setPath: ({ path }, ctx) => publishAndSave(id, { path }, ctx),
				setAccess: ({ access }, ctx) => publishAndSave(id, { access }, ctx),
			};
		},
	});
}
