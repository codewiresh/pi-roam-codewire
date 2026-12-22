// Internal server <-> worker / web contracts (`codewire.environments.targets`, `codewire.environments.discovery`).

import { arr, int, method, obj, Server, type Static, str, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodewireEnvironmentId, DiscoveredEnv, Placement } from "./contract.ts";
import { codewirePlugin } from "./plugin.ts";

export const CodewireTarget = obj({
	host: str(),
	user: str(),
	knownHostsFile: str(),
	hostKeyAlias: str(),
	configFile: str(),
	placement: Placement,
	envName: str(),
	revision: int(),
});
export type CodewireTarget = Static<typeof CodewireTarget>;

export const CodewireTargets = codewirePlugin.remote("targets", {
	version: 1,
	params: { workspace: WorkspaceId, machine: CodewireEnvironmentId },
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		target: method(undefined, CodewireTarget),
	},
});

export const ConfiguredEnv = obj({
	id: CodewireEnvironmentId,
	envName: str(),
	placement: Placement,
	region: str(),
	state: str(),
});
export type ConfiguredEnv = Static<typeof ConfiguredEnv>;

export const CodewireDiscovery = codewirePlugin.remote("discovery", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		list: method(undefined, arr(DiscoveredEnv)),
		listConfigured: method(undefined, arr(ConfiguredEnv)),
	},
});
