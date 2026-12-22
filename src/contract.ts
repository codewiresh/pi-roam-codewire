// Public contract of `codewire.environments`:
// - `CodewireAccount`: seeded at Global, holds `cw` CLI/server settings and default VM preferences.
// - `CodewireEnvironment`: implements `pi.environments.machine` for Cloud Sandboxes and Local VMs.
// - `CodewirePreview`: live web preview pane for a port running inside a `CodewireEnvironment`.

import {
	admin,
	arr,
	bool,
	editor,
	type IdOf,
	int,
	method,
	nul,
	obj,
	oneOf,
	opt,
	Problem,
	type Static,
	str,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { Machine, MachineStatus } from "@earendil-works/pi-roam/v1/environments";
import { messages } from "./messages.ts";
import { codewirePlugin } from "./plugin.ts";

export const Placement = oneOf("cloud", "local");
export type Placement = Static<typeof Placement>;

export const PreviewAccess = oneOf("creator", "org_members", "public");
export type PreviewAccess = Static<typeof PreviewAccess>;

export const Isolation = oneOf("standard", "gvisor", "confidential");
export type Isolation = Static<typeof Isolation>;

export const AccountConfig = obj({
	cwBinary: str(),
	server: str(),
	org: str(),
	defaultPlacement: Placement,
	defaultRegion: str(),
	defaultCpu: str(),
	defaultMemory: str(),
	defaultDisk: str(),
	defaultProfile: str(),
	defaultIdleSuspend: str(),
	defaultPreviewAccess: PreviewAccess,
});
export type AccountConfig = Static<typeof AccountConfig>;

export const AccountStatus = obj({
	ok: bool(),
	cwVersion: str(),
	summary: str(),
	checkedAt: str(),
	problem: union([Problem, nul()]),
});
export type AccountStatus = Static<typeof AccountStatus>;

export const DiscoveredEnv = obj({
	name: str(),
	id: str(),
	placement: Placement,
	state: str(),
	region: str(),
});
export type DiscoveredEnv = Static<typeof DiscoveredEnv>;

export const CodewireAccount = codewirePlugin.thing("account", {
	version: 1,
	seed: { name: "Codewire", input: {} },
	input: obj({}),
	ticks: {
		read: { label: messages.message("accountTitle"), for: "people", atLeast: viewer },
		manage: { label: messages.message("tickManage"), for: "people", gives: ["read"], atLeast: admin },
	},
	members: {
		config: { schema: AccountConfig, tick: "read" },
		status: { schema: AccountStatus, tick: "read" },
		discovered: { schema: arr(DiscoveredEnv), tick: "read" },
		updateConfig: {
			member: method(
				obj({
					cwBinary: opt(str()),
					server: opt(str()),
					org: opt(str()),
					defaultPlacement: opt(Placement),
					defaultRegion: opt(str()),
					defaultCpu: opt(str()),
					defaultMemory: opt(str()),
					defaultDisk: opt(str()),
					defaultProfile: opt(str()),
					defaultIdleSuspend: opt(str()),
					defaultPreviewAccess: opt(PreviewAccess),
				}),
				AccountConfig,
			),
			tick: "manage",
		},
		check: { member: method(obj({}), AccountStatus), tick: "manage" },
		listEnvironments: { member: method(obj({ placement: opt(Placement) }), arr(DiscoveredEnv)), tick: "read" },
	},
});
export type CodewireAccountId = IdOf<typeof CodewireAccount>;

export const EnvDetails = obj({
	envName: str(),
	envId: str(),
	placement: Placement,
	state: str(),
	region: str(),
	cpu: str(),
	memory: str(),
	profile: str(),
	repo: str(),
	problem: union([Problem, nul()]),
});
export type EnvDetails = Static<typeof EnvDetails>;

export const SnapshotInfo = obj({
	name: str(),
	envName: str(),
});
export type SnapshotInfo = Static<typeof SnapshotInfo>;

export const CodewireEnvironment = codewirePlugin.thing("environment", {
	implements: Machine,
	version: 1,
	input: obj({
		mode: oneOf("create", "attach"),
		placement: opt(Placement),
		envName: str({ min: 1, max: 128 }),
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
	ticks: {
		edit: { label: messages.message("tickEdit"), for: "people", gives: ["read"], atLeast: editor, here: true },
	},
	members: {
		status: { schema: MachineStatus, tick: "read" },
		details: { schema: EnvDetails, tick: "read" },
		refresh: { member: method(obj({}), EnvDetails), tick: "edit" },
		start: { member: method(obj({}), EnvDetails), tick: "edit" },
		stop: { member: method(obj({}), EnvDetails), tick: "edit" },
		suspend: { member: method(obj({}), EnvDetails), tick: "edit" },
		resume: { member: method(obj({}), EnvDetails), tick: "edit" },
		snapshot: { member: method(obj({ name: opt(str({ max: 128 })) }), SnapshotInfo), tick: "edit" },
		fork: { member: method(obj({ name: str({ min: 1, max: 128 }) }), EnvDetails), tick: "edit" },
	},
});
export type CodewireEnvironmentId = IdOf<typeof CodewireEnvironment>;
export const CodewireEnvironmentId = str<CodewireEnvironmentId>({ min: 1, max: 200 });

export const PreviewDetails = obj({
	env: CodewireEnvironmentId,
	envName: str(),
	port: int({ min: 1, max: 65535 }),
	path: str(),
	access: PreviewAccess,
	url: str(),
	problem: union([Problem, nul()]),
});
export type PreviewDetails = Static<typeof PreviewDetails>;

export const CodewirePreviewView = codewirePlugin.id("preview-view");

export const CodewirePreview = codewirePlugin.thing("preview", {
	version: 1,
	input: obj({
		env: CodewireEnvironmentId,
		port: int({ min: 1, max: 65535 }),
		path: opt(str({ max: 512 })),
		access: opt(PreviewAccess),
	}),
	ticks: {
		read: { label: messages.message("previewTitle"), for: "people", atLeast: viewer },
		open: { label: messages.message("tickOpen"), for: "people", gives: ["read"], atLeast: editor, here: true },
	},
	members: {
		details: { schema: PreviewDetails, tick: "read" },
		refresh: { member: method(obj({}), PreviewDetails), tick: "open" },
		setPath: { member: method(obj({ path: str({ max: 512 }) }), PreviewDetails), tick: "open" },
		setAccess: { member: method(obj({ access: PreviewAccess }), PreviewDetails), tick: "open" },
	},
});
export type CodewirePreviewId = IdOf<typeof CodewirePreview>;
export const CodewirePreviewId = str<CodewirePreviewId>({ min: 1, max: 200 });
