// Server coordinator (`CodewireAccess`): handles `cw` CLI checks, environment auto-wake,
// isolated SSH target preparation, and port publishing/unpublishing.

import {
	arr,
	type Ctx,
	type FacetHost,
	int,
	method,
	nul,
	obj,
	opt,
	type PiRoamPrincipal,
	Problem,
	type Reference,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import {
	AccountStatus,
	CodewireEnvironmentId,
	DiscoveredEnv,
	EnvDetails,
	Placement,
	PreviewAccess,
	SnapshotInfo,
} from "../contract.ts";
import { CodewireTarget } from "../own.ts";
import { codewirePlugin } from "../plugin.ts";
import {
	cwFork,
	cwInfo,
	cwLifecycle,
	cwList,
	cwListPorts,
	cwPublishPort,
	cwSnapshot,
	cwUnpublishPort,
	cwVersion,
	prepareSshFiles,
} from "./cw.ts";
import { problemOf } from "./problems.ts";
import { CodewireStore } from "./store.ts";

const StatusDoc = codewirePlugin.document("account-status", {
	schema: obj({
		status: AccountStatus,
		discovered: arr(DiscoveredEnv),
	}),
	version: 1,
	initial: () => ({
		status: {
			ok: false,
			cwVersion: "",
			summary: "Not checked yet",
			checkedAt: "",
			problem: null,
		},
		discovered: [],
	}),
});

export const PublishedPort = obj({
	port: int(),
	label: str(),
	access: PreviewAccess,
	url: str(),
});

export const CodewireAccess = codewirePlugin.local("access", {
	version: 1,
	params: {},
	members: {
		accountStatus: AccountStatus,
		discovered: arr(DiscoveredEnv),
		checkAccount: method(obj({}), AccountStatus),
		listEnvironments: method(obj({ placement: opt(Placement) }), arr(DiscoveredEnv)),
		prepareTarget: method(obj({ machine: CodewireEnvironmentId }), CodewireTarget),
		reportProblem: method(
			obj({ machine: CodewireEnvironmentId, revision: int(), problem: union([Problem, nul()]) }),
			nul(),
		),
		refreshEnv: method(obj({ machine: CodewireEnvironmentId }), EnvDetails),
		lifecycleEnv: method(
			obj({
				machine: CodewireEnvironmentId,
				action: str(),
			}),
			EnvDetails,
		),
		snapshotEnv: method(obj({ machine: CodewireEnvironmentId, name: opt(str()) }), SnapshotInfo),
		forkEnv: method(obj({ machine: CodewireEnvironmentId, name: str() }), EnvDetails),
		listPorts: method(obj({ machine: CodewireEnvironmentId }), arr(PublishedPort)),
		publishPort: method(
			obj({
				machine: CodewireEnvironmentId,
				port: int(),
				label: opt(str()),
				access: opt(PreviewAccess),
			}),
			PublishedPort,
		),
		unpublishPort: method(obj({ machine: CodewireEnvironmentId, port: int() }), nul()),
	},
});

export type CodewireAccessRef = Reference<typeof CodewireAccess>;

async function loadEnvRecord(machine: CodewireEnvironmentId, ctx: Ctx) {
	const store = await ctx.get(CodewireStore, {});
	const stored = await store.envs.get(machine, ctx);
	if (!stored || !stored.envName) {
		throw new Error("Codewire environment is not configured.");
	}
	return { store, stored, account: store.account.value };
}

export function serveAccess(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(CodewireAccess, (_params, self) => {
		const statusDoc = self.document(StatusDoc);

		return {
			accountStatus: self.derive([statusDoc], ([d]) => d.status),
			discovered: self.derive([statusDoc], ([d]) => d.discovered),

			checkAccount: async (_args, ctx) => {
				const store = await ctx.get(CodewireStore, {});
				const config = store.account.value.config;
				const checkedAt = new Date().toISOString();
				try {
					const ver = await cwVersion(config, ctx.abortSignal);
					const envs = await cwList(config, undefined, ctx.abortSignal);
					const cloudCount = envs.filter((e) => e.placement === "cloud").length;
					const localCount = envs.filter((e) => e.placement === "local").length;
					const status: AccountStatus = {
						ok: true,
						cwVersion: ver,
						summary: `${ver} · ${cloudCount} cloud, ${localCount} local`,
						checkedAt,
						problem: null,
					};
					await statusDoc.change((draft) => {
						draft.status = status;
						draft.discovered = envs;
					}, ctx);
					return status;
				} catch (error) {
					const status: AccountStatus = {
						ok: false,
						cwVersion: "",
						summary: "Codewire CLI check failed",
						checkedAt,
						problem: problemOf(error),
					};
					await statusDoc.change((draft) => {
						draft.status = status;
					}, ctx);
					return status;
				}
			},

			listEnvironments: async ({ placement }, ctx) => {
				const store = await ctx.get(CodewireStore, {});
				const envs = await cwList(store.account.value.config, placement, ctx.abortSignal);
				await statusDoc.change((draft) => {
					draft.discovered = envs;
				}, ctx);
				return envs;
			},

			prepareTarget: async ({ machine }, ctx) => {
				const { store, stored, account } = await loadEnvRecord(machine, ctx);
				const config = account.config;
				// Check current state and auto-wake suspended or stopped environments before opening SSH.
				let info = await cwInfo(config, stored.placement, stored.envName, ctx.abortSignal);
				if (info.state === "suspended") {
					info = await cwLifecycle(config, stored.placement, stored.envName, "resume", ctx.abortSignal);
				} else if (info.state === "stopped" || info.state === "hibernated" || info.state.startsWith("stopped")) {
					info = await cwLifecycle(config, stored.placement, stored.envName, "start", ctx.abortSignal);
				}
				const ssh = await prepareSshFiles(config, stored.placement, stored.envName, ctx.abortSignal);
				const nextRev = stored.revision + 1;
				await store.putEnv(
					{
						thing: machine,
						value: {
							...stored,
							envId: info.id || stored.envId,
							state: info.state,
							region: info.region || stored.region,
							cpu: info.cpu || stored.cpu,
							memory: info.memory || stored.memory,
							profile: info.profile || stored.profile,
							revision: nextRev,
							problem: null,
						},
					},
					ctx,
				);
				return {
					host: ssh.host,
					user: ssh.user,
					knownHostsFile: ssh.knownHostsFile,
					hostKeyAlias: ssh.hostKeyAlias,
					configFile: ssh.configFile,
					placement: stored.placement,
					envName: stored.envName,
					revision: nextRev + account.revision,
				};
			},

			reportProblem: async ({ machine, revision, problem }, ctx) => {
				const store = await ctx.get(CodewireStore, {});
				const stored = await store.envs.get(machine, ctx);
				if (!stored || stored.revision > revision) return null;
				await store.putEnv({ thing: machine, value: { ...stored, problem } }, ctx);
				return null;
			},

			refreshEnv: async ({ machine }, ctx) => {
				const { store, stored, account } = await loadEnvRecord(machine, ctx);
				try {
					const info = await cwInfo(account.config, stored.placement, stored.envName, ctx.abortSignal);
					const updated = {
						...stored,
						envId: info.id || stored.envId,
						state: info.state,
						region: info.region || stored.region,
						cpu: info.cpu || stored.cpu,
						memory: info.memory || stored.memory,
						profile: info.profile || stored.profile,
						problem: null,
					};
					await store.putEnv({ thing: machine, value: updated }, ctx);
					return updated;
				} catch (error) {
					const prob = problemOf(error);
					const updated = { ...stored, problem: prob };
					await store.putEnv({ thing: machine, value: updated }, ctx);
					return updated;
				}
			},

			lifecycleEnv: async ({ machine, action }, ctx) => {
				const { store, stored, account } = await loadEnvRecord(machine, ctx);
				const act = action as "start" | "stop" | "suspend" | "resume" | "hibernate";
				const info = await cwLifecycle(account.config, stored.placement, stored.envName, act, ctx.abortSignal);
				const updated = {
					...stored,
					envId: info.id || stored.envId,
					state: info.state,
					revision: stored.revision + 1,
					problem: null,
				};
				await store.putEnv({ thing: machine, value: updated }, ctx);
				return updated;
			},

			snapshotEnv: async ({ machine, name }, ctx) => {
				const { stored, account } = await loadEnvRecord(machine, ctx);
				return cwSnapshot(account.config, stored.placement, stored.envName, name, ctx.abortSignal);
			},

			forkEnv: async ({ machine, name }, ctx) => {
				const { stored, account } = await loadEnvRecord(machine, ctx);
				const info = await cwFork(account.config, stored.placement, stored.envName, name, ctx.abortSignal);
				return {
					envName: info.name,
					envId: info.id,
					placement: info.placement,
					state: info.state,
					region: info.region,
					cpu: info.cpu,
					memory: info.memory,
					profile: info.profile,
					repo: stored.repo,
					problem: null,
				};
			},

			listPorts: async ({ machine }, ctx) => {
				const { stored, account } = await loadEnvRecord(machine, ctx);
				return cwListPorts(account.config, stored.placement, stored.envName, ctx.abortSignal);
			},

			publishPort: async ({ machine, port, label, access }, ctx) => {
				const { stored, account } = await loadEnvRecord(machine, ctx);
				return cwPublishPort(
					account.config,
					stored.placement,
					stored.envName,
					port,
					{ label, access },
					ctx.abortSignal,
				);
			},

			unpublishPort: async ({ machine, port }, ctx) => {
				const { stored, account } = await loadEnvRecord(machine, ctx);
				await cwUnpublishPort(account.config, stored.placement, stored.envName, port, ctx.abortSignal);
				return null;
			},
		};
	});
}
