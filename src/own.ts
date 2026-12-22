// Internal server <-> worker contract (`codewire.environments.targets`).

import { int, method, obj, Server, type Static, str, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodewireEnvironmentId, Placement } from "./contract.ts";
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
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		lookup: method(obj({ machine: CodewireEnvironmentId, workspace: WorkspaceId }), CodewireTarget),
	},
});
