// Worker facet of `codewire.environments`:
// - Registers `CodewireEnvironment` in the harness (`thingHarness`) and provides `MachineEnvs` so coding tools,
//   stdio MCP servers, HTTP fetches, and uploads run inside the Codewire VM via `pi-env`.
// - Exposes `thingTools` so agents can create, attach, start, stop, suspend, resume, snapshot, fork environments,
//   and open live previews beside the chat.

import { agentTool, bool, contribute, defineFacet, int, obj, opt, str, Workspace, WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	chord,
	connectionFetch,
	openProcess,
	piEnvDaemons,
	RemoteExecutionEnv,
	remoteUploadsDir,
	sshConnection,
} from "@earendil-works/pi-roam/v1/worker";
import { MachineEnvs } from "@earendil-works/pi-roam/v1/worker/environments";
import {
	answered,
	defineTool,
	getThingWith,
	makeAsAgents,
	thingHarness,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import {
	CodewireEnvironment,
	CodewireEnvironmentId,
	CodewirePreview,
	CodewirePreviewId,
	Isolation,
	Placement,
	PreviewAccess,
	SnapshotInfo,
} from "./contract.ts";
import { CodewireTargets } from "./own.ts";
import { codewirePlugin } from "./plugin.ts";
import { EnvConnections } from "./worker/host-connections.ts";

const ENV_FROM = `\`env\` from ${agentTool(Workspace.name, "things")} or a create/attach answer`;

const ENV_INSTRUCTIONS =
	"Codewire Environments are isolated Cloud Sandboxes and Local VMs with credential-proxy security (keys never enter " +
	"the VM). Create or attach an environment, then move your session to it with " +
	'`pi__sessions__session__configure({ location: { machine: env, folder: "/workspace" } })` to run coding tools and ' +
	"terminals inside it. Port forwards (`pi__ports__forwards__open`) work natively on Codewire environments via `cw ports`.";

const PREVIEW_INSTRUCTIONS =
	"Opens a live Codewire Preview in a Pi Roam pane beside the chat. Call `open({ env, port, name?, path?, access? })` " +
	"then `pi__things__workspace__open({ thing: preview })` so the user sees the live app immediately.";

export default defineFacet((host, self) => {
	thingHarness(self, CodewireEnvironment);
	thingHarness(self, CodewirePreview);

	contribute(host, codewirePlugin.id("machine-envs"), (part) => {
		const connections = part.open(
			async () =>
				new EnvConnections({
					sshConnection,
					piEnvDaemons,
					RemoteExecutionEnv,
					openProcess,
					connectionFetch,
					lookup: (machine, workspace, context) =>
						chord(
							async (ctx) => (await ctx.get(CodewireTargets, { workspace, machine })).target(ctx),
							context,
						),
				}),
			(opened) => opened.close(),
		);
		part.contribute(MachineEnvs, [
			{
				kind: CodewireEnvironment.name,
				env: (machine, workspace, location, context) =>
					connections.value.env(machine as CodewireEnvironmentId, workspace, location, context),
				process: (machine, workspace, location, options, context) =>
					connections.value.process(machine as CodewireEnvironmentId, workspace, location, options, context),
				fetch: (machine, workspace, input, init, context) =>
					connections.value.fetch(machine as CodewireEnvironmentId, workspace, input, init, context),
				uploads: async (machine, workspace, context) => {
					const info = await connections.value.info(machine as CodewireEnvironmentId, workspace, context);
					return remoteUploadsDir(info);
				},
			},
		]);
	});

	thingTools(self, CodewireEnvironment, {
		description: "Codewire Environments: create, attach, control, snapshot, and fork isolated Cloud Sandboxes and Local VMs.",
		instructions: ENV_INSTRUCTIONS,
		tools: (here) => [
			defineTool({
				name: "create",
				description:
					"Creates a new Codewire Cloud Sandbox or Local VM and registers it as a machine in this workspace. Answers `{ env }`.",
				parameters: obj({
					name: str({ min: 1, max: 128 }),
					workspace: opt(WorkspaceId),
					envName: opt(str({ min: 1, max: 128 })),
					placement: opt(Placement),
					repo: opt(str({ max: 512 })),
					preset: opt(str({ max: 128 })),
					region: opt(str({ max: 64 })),
					cpu: opt(str({ max: 32 })),
					memory: opt(str({ max: 32 })),
					disk: opt(str({ max: 32 })),
					profile: opt(str({ max: 128 })),
					noProfile: opt(bool()),
					isolation: opt(Isolation),
					idleSuspend: opt(str({ max: 32 })),
					snapshot: opt(str({ max: 128 })),
				}),
				structuredOutputSchema: obj({ env: CodewireEnvironmentId }),
				execute: async (args, _api, context) => {
					const env = await chord(
						async (ctx) =>
							makeAsAgents(
								here.workspace,
								args.workspace,
								CodewireEnvironment,
								{
									name: args.name,
									input: {
										mode: "create",
										envName: args.envName ?? args.name,
										placement: args.placement,
										repo: args.repo,
										preset: args.preset,
										region: args.region,
										cpu: args.cpu,
										memory: args.memory,
										disk: args.disk,
										profile: args.profile,
										noProfile: args.noProfile,
										isolation: args.isolation,
										idleSuspend: args.idleSuspend,
										snapshot: args.snapshot,
									},
								},
								ctx,
							),
						context,
					);
					return answered({ env: env as CodewireEnvironmentId });
				},
			}),
			defineTool({
				name: "attach",
				description:
					"Attaches an existing Codewire Cloud Sandbox or Local VM to this workspace as a machine. Answers `{ env }`.",
				parameters: obj({
					name: str({ min: 1, max: 128 }),
					workspace: opt(WorkspaceId),
					envName: str({ min: 1, max: 128 }),
					placement: opt(Placement),
				}),
				structuredOutputSchema: obj({ env: CodewireEnvironmentId }),
				execute: async (args, _api, context) => {
					const env = await chord(
						async (ctx) =>
							makeAsAgents(
								here.workspace,
								args.workspace,
								CodewireEnvironment,
								{
									name: args.name,
									input: {
										mode: "attach",
										envName: args.envName,
										placement: args.placement,
									},
								},
								ctx,
							),
						context,
					);
					return answered({ env: env as CodewireEnvironmentId });
				},
			}),
			defineTool({
				name: "start",
				description: `Starts a stopped Codewire environment (${ENV_FROM}).`,
				parameters: obj({ env: CodewireEnvironmentId }),
				execute: async ({ env }, _api, context) => {
					const details = await chord(
						async (ctx) => (await getThingWith(CodewireEnvironment, env, "edit", ctx)).start({}, ctx),
						context,
					);
					return answered(details);
				},
			}),
			defineTool({
				name: "stop",
				description: `Stops a running Codewire environment, keeping its disk (${ENV_FROM}).`,
				parameters: obj({ env: CodewireEnvironmentId }),
				execute: async ({ env }, _api, context) => {
					const details = await chord(
						async (ctx) => (await getThingWith(CodewireEnvironment, env, "edit", ctx)).stop({}, ctx),
						context,
					);
					return answered(details);
				},
			}),
			defineTool({
				name: "suspend",
				description: `Suspends a running cloud Codewire environment in place, keeping processes in RAM (${ENV_FROM}).`,
				parameters: obj({ env: CodewireEnvironmentId }),
				execute: async ({ env }, _api, context) => {
					const details = await chord(
						async (ctx) => (await getThingWith(CodewireEnvironment, env, "edit", ctx)).suspend({}, ctx),
						context,
					);
					return answered(details);
				},
			}),
			defineTool({
				name: "resume",
				description: `Resumes a suspended cloud Codewire environment (${ENV_FROM}).`,
				parameters: obj({ env: CodewireEnvironmentId }),
				execute: async ({ env }, _api, context) => {
					const details = await chord(
						async (ctx) => (await getThingWith(CodewireEnvironment, env, "edit", ctx)).resume({}, ctx),
						context,
					);
					return answered(details);
				},
			}),
			defineTool({
				name: "snapshot",
				description: `Takes a disk snapshot of a Codewire environment (${ENV_FROM}).`,
				parameters: obj({ env: CodewireEnvironmentId, name: opt(str({ max: 128 })) }),
				structuredOutputSchema: SnapshotInfo,
				execute: async ({ env, name }, _api, context) => {
					const snap = await chord(
						async (ctx) => (await getThingWith(CodewireEnvironment, env, "edit", ctx)).snapshot({ name }, ctx),
						context,
					);
					return answered(snap);
				},
			}),
			defineTool({
				name: "fork",
				description: `Live-forks a Codewire cloud environment into a new environment (${ENV_FROM}).`,
				parameters: obj({ env: CodewireEnvironmentId, name: str({ min: 1, max: 128 }) }),
				execute: async ({ env, name }, _api, context) => {
					const forked = await chord(
						async (ctx) => (await getThingWith(CodewireEnvironment, env, "edit", ctx)).fork({ name }, ctx),
						context,
					);
					return answered(forked);
				},
			}),
		],
	});

	thingTools(self, CodewirePreview, {
		description: "Codewire Previews: publish a port from a Codewire Environment and open a live preview pane beside the chat.",
		instructions: PREVIEW_INSTRUCTIONS,
		tools: (here) => [
			defineTool({
				name: "open",
				description:
					"Publishes a port on a Codewire environment and creates a live Preview thing to open beside the chat. Answers `{ preview }`.",
				parameters: obj({
					env: CodewireEnvironmentId,
					port: int({ min: 1, max: 65535 }),
					workspace: opt(WorkspaceId),
					name: opt(str({ min: 1, max: 128 })),
					path: opt(str({ max: 512 })),
					access: opt(PreviewAccess),
				}),
				structuredOutputSchema: obj({ preview: CodewirePreviewId }),
				execute: async ({ env, port, workspace, name, path, access }, _api, context) => {
					const preview = await chord(
						async (ctx) =>
							makeAsAgents(
								here.workspace,
								workspace,
								CodewirePreview,
								{
									name: name ?? `Preview :${port}`,
									input: { env, port, path, access },
								},
								ctx,
							),
						context,
					);
					return answered({ preview: preview as CodewirePreviewId });
				},
			}),
		],
	});
});
