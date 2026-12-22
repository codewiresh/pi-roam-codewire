// Serves `CodewireTargets` on the server host so session workers can open `pi-env` over Codewire SSH.

import { allow, constant, type FacetHost, forbidden, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { machineAccess } from "@earendil-works/pi-roam/v1/server/environments";
import { CodewireDiscovery, CodewireTargets } from "../own.ts";
import { CodewireAccess } from "./access.ts";
import { CodewireStore } from "./store.ts";

export function serveTargets(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		CodewireTargets,
		(_params, _principal, _admitted, self) => {
			const access = self.get(CodewireAccess, {});
			return {
				lookup: async ({ machine, workspace }, ctx) => {
					const perm = await machineAccess(ctx, workspace, machine);
					if (perm !== "use") {
						throw forbidden("codewire", "Not allowed to use this Codewire environment in this workspace.");
					}
					return access.prepareTarget({ machine }, ctx);
				},
			};
		},
		{ admit: () => constant(allow({})) },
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
