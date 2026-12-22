// `CodewireAccount` thing server: exposes global `cw` settings, health check, and environment discovery.

import type { FacetHost, PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { CodewireAccount } from "../contract.ts";
import { CodewireAccess } from "./access.ts";
import { CodewireStore } from "./store.ts";

export function serveAccount(host: FacetHost<PiRoamPrincipal>): void {
	thingServer(host, CodewireAccount, {
		implement: ({ self }) => {
			const store = self.get(CodewireStore, {});
			const access = self.get(CodewireAccess, {});
			return {
				config: () => self.derive([store.account], ([a]) => a.config),
				status: () => access.accountStatus,
				discovered: () => access.discovered,
				updateConfig: async (patch, ctx) => {
					const cur = store.account.value.config;
					const next = {
						cwBinary: patch.cwBinary ?? cur.cwBinary,
						server: patch.server ?? cur.server,
						org: patch.org ?? cur.org,
						defaultPlacement: patch.defaultPlacement ?? cur.defaultPlacement,
						defaultRegion: patch.defaultRegion ?? cur.defaultRegion,
						defaultCpu: patch.defaultCpu ?? cur.defaultCpu,
						defaultMemory: patch.defaultMemory ?? cur.defaultMemory,
						defaultDisk: patch.defaultDisk ?? cur.defaultDisk,
						defaultProfile: patch.defaultProfile ?? cur.defaultProfile,
						defaultIdleSuspend: patch.defaultIdleSuspend ?? cur.defaultIdleSuspend,
						defaultPreviewAccess: patch.defaultPreviewAccess ?? cur.defaultPreviewAccess,
					};
					return store.setAccount(next, ctx);
				},
				check: (_args, ctx) => access.checkAccount({}, ctx),
				listEnvironments: (args, ctx) => access.listEnvironments(args, ctx),
			};
		},
	});
}
