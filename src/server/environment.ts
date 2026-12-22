// `CodewireEnvironment` thing server (implements `pi.environments.machine`).

import type { FacetHost, PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { CodewireEnvironment, type CodewireEnvironmentId } from "../contract.ts";
import { CodewireAccess } from "./access.ts";
import { cwCreate, cwInfo } from "./cw.ts";
import { CodewireStore } from "./store.ts";

export function serveEnvironment(host: FacetHost<PiRoamPrincipal>): void {
	thingServer(host, CodewireEnvironment, {
		create: async ({ thing, input }, ctx) => {
			const store = await ctx.get(CodewireStore, {});
			const config = store.account.value.config;
			const placement = input.placement ?? config.defaultPlacement;
			const info =
				input.mode === "create"
					? await cwCreate(
							config,
							{
								placement,
								name: input.envName,
								repo: input.repo,
								preset: input.preset,
								region: input.region,
								cpu: input.cpu,
								memory: input.memory,
								disk: input.disk,
								profile: input.profile,
								noProfile: input.noProfile,
								isolation: input.isolation,
								idleSuspend: input.idleSuspend,
								snapshot: input.snapshot,
							},
							ctx.abortSignal,
						)
					: await cwInfo(config, placement, input.envName, ctx.abortSignal);

			await store.putEnv(
				{
					thing: thing as CodewireEnvironmentId,
					value: {
						envName: info.name,
						envId: info.id,
						placement: info.placement,
						state: info.state,
						region: info.region,
						cpu: info.cpu || input.cpu || config.defaultCpu,
						memory: info.memory || input.memory || config.defaultMemory,
						profile: info.profile || input.profile || config.defaultProfile,
						repo: input.repo ?? "",
						revision: 1,
						problem: null,
					},
				},
				ctx,
			);
		},

		remove: async ({ thing }, ctx) => {
			const store = await ctx.get(CodewireStore, {});
			await store.deleteEnv({ thing: thing as CodewireEnvironmentId }, ctx);
		},

		implement: ({ thing, self }) => {
			const envId = thing as CodewireEnvironmentId;
			const store = self.get(CodewireStore, {});
			const access = self.get(CodewireAccess, {});
			const stored = store.envs.at(envId);

			return {
				status: () =>
					self.derive([stored], ([s]) => {
						if (!s || !s.envName) return "unavailable" as const;
						return s.problem ? ("unavailable" as const) : ("ready" as const);
					}),
				details: () =>
					self.derive([stored], ([s]) => ({
						envName: s?.envName ?? "",
						envId: s?.envId ?? "",
						placement: s?.placement ?? ("cloud" as const),
						state: s?.state ?? "unknown",
						region: s?.region ?? "",
						cpu: s?.cpu ?? "",
						memory: s?.memory ?? "",
						profile: s?.profile ?? "",
						repo: s?.repo ?? "",
						problem: s?.problem ?? null,
					})),
				refresh: (_args, ctx) => access.refreshEnv({ machine: envId }, ctx),
				start: (_args, ctx) => access.lifecycleEnv({ machine: envId, action: "start" }, ctx),
				stop: (_args, ctx) => access.lifecycleEnv({ machine: envId, action: "stop" }, ctx),
				suspend: (_args, ctx) => access.lifecycleEnv({ machine: envId, action: "suspend" }, ctx),
				resume: (_args, ctx) => access.lifecycleEnv({ machine: envId, action: "resume" }, ctx),
				snapshot: ({ name }, ctx) => access.snapshotEnv({ machine: envId, name }, ctx),
				fork: ({ name }, ctx) => access.forkEnv({ machine: envId, name }, ctx),
			};
		},
	});
}
