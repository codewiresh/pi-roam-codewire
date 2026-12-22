// Serves `CodewireTargets` on the server host so session workers can open `pi-env` over Codewire SSH,
// plus `CodewireDiscovery` for listing available and configured Codewire environments in the UI.

import {
	type Admission,
	type AdmitSelf,
	allow,
	constant,
	deny,
	type FacetHost,
	type PiRoamPrincipal,
	type Watchable,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { callerOfPrincipal, givesTo } from "@earendil-works/pi-roam/v1/server";
import { machineAvailable } from "@earendil-works/pi-roam/v1/server/environments";
import { CodewireEnvironment, type CodewireEnvironmentId } from "../contract.ts";
import { CodewireDiscovery, CodewireTargets } from "../own.ts";
import { CodewireAccess } from "./access.ts";
import { CodewireStore } from "./store.ts";

const NOT_WORKING: Admission<never> = deny("codewire: not an agent working on this Codewire environment here");
const WORKING: Admission<Record<string, never>> = allow({});

function admitWorking(
	{ workspace, machine }: { readonly workspace: WorkspaceId; readonly machine: CodewireEnvironmentId },
	principal: PiRoamPrincipal,
	self: AdmitSelf,
): Watchable<Admission<Record<string, never>>> {
	const caller = callerOfPrincipal(principal);
	if (caller.kind !== "agent") return constant(NOT_WORKING);
	const answers = givesTo(self, workspace, caller);
	return self.derive([answers], ([all]) => {
		const answer = Object.hasOwn(all, machine) ? all[machine] : undefined;
		return answer?.kind === CodewireEnvironment.name && machineAvailable(caller, answer) ? WORKING : NOT_WORKING;
	});
}

export function serveTargets(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		CodewireTargets,
		({ machine }, _principal, _admitted, self) => {
			const access = self.get(CodewireAccess, {});
			return {
				target: (ctx) => access.prepareTarget({ machine }, ctx),
			};
		},
		{ admit: admitWorking },
	);

	host.serve(
		CodewireDiscovery,
		(_params, _principal, _admitted, self) => {
			const access = self.get(CodewireAccess, {});
			const store = self.get(CodewireStore, {});
			return {
				list: (ctx) => access.listEnvironments({}, ctx),
				listConfigured: (ctx) => store.listConfiguredEnvs({}, ctx),
			};
		},
		{ admit: () => constant(allow({})) },
	);
}
