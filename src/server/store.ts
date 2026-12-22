// Persistent Chord documents for `codewire.environments`.

import {
	arr,
	type FacetHost,
	int,
	keyed,
	method,
	nul,
	obj,
	type PiRoamPrincipal,
	Problem,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import {
	AccountConfig,
	CodewireEnvironmentId,
	CodewirePreviewId,
	Placement,
	PreviewAccess,
} from "../contract.ts";
import { ConfiguredEnv } from "../own.ts";
import { codewirePlugin } from "../plugin.ts";

export const DEFAULT_ACCOUNT_CONFIG: AccountConfig = {
	cwBinary: "cw",
	server: "",
	org: "",
	defaultPlacement: "cloud",
	defaultRegion: "",
	defaultCpu: "4",
	defaultMemory: "8GB",
	defaultDisk: "",
	defaultProfile: "",
	defaultIdleSuspend: "30m",
	defaultPreviewAccess: "creator",
};

export const StoredEnvDoc = obj({
	envName: str(),
	envId: str(),
	placement: Placement,
	state: str(),
	region: str(),
	cpu: str(),
	memory: str(),
	profile: str(),
	repo: str(),
	revision: int(),
	problem: union([Problem, nul()]),
});
export type StoredEnv = Static<typeof StoredEnvDoc>;

export const StoredPreviewDoc = obj({
	env: CodewireEnvironmentId,
	port: int(),
	path: str(),
	access: PreviewAccess,
	url: str(),
	problem: union([Problem, nul()]),
});
export type StoredPreview = Static<typeof StoredPreviewDoc>;

const AccountDoc = codewirePlugin.document("account", {
	schema: obj({ config: AccountConfig, revision: int() }),
	version: 1,
	persist: true,
	checkpointWhen: () => true,
	initial: () => ({ config: DEFAULT_ACCOUNT_CONFIG, revision: 1 }),
});

const EnvsDoc = codewirePlugin.document("environments", {
	schema: StoredEnvDoc,
	version: 1,
	keyed: true,
	persist: true,
	initial: () => ({
		envName: "",
		envId: "",
		placement: "cloud" as const,
		state: "unknown",
		region: "",
		cpu: "",
		memory: "",
		profile: "",
		repo: "",
		revision: 1,
		problem: null,
	}),
});

const EnvIndexDoc = codewirePlugin.document("env-index", {
	schema: obj({ ids: arr(CodewireEnvironmentId) }),
	version: 1,
	persist: true,
	checkpointWhen: () => true,
	initial: () => ({ ids: [] }),
});

const PreviewsDoc = codewirePlugin.document("previews", {
	schema: StoredPreviewDoc,
	version: 1,
	keyed: true,
	persist: true,
	initial: () => ({
		env: "unassigned" as CodewireEnvironmentId,
		port: 0,
		path: "/",
		access: "creator" as const,
		url: "",
		problem: null,
	}),
});

export const CodewireStore = codewirePlugin.local("store", {
	version: 1,
	params: {},
	members: {
		account: obj({ config: AccountConfig, revision: int() }),
		envs: keyed(StoredEnvDoc),
		previews: keyed(StoredPreviewDoc),
		setAccount: method(AccountConfig, AccountConfig),
		putEnv: method(obj({ thing: CodewireEnvironmentId, value: StoredEnvDoc }), StoredEnvDoc),
		deleteEnv: method(obj({ thing: CodewireEnvironmentId }), nul()),
		listConfiguredEnvs: method(obj({}), arr(ConfiguredEnv)),
		putPreview: method(obj({ thing: CodewirePreviewId, value: StoredPreviewDoc }), StoredPreviewDoc),
		deletePreview: method(obj({ thing: CodewirePreviewId }), nul()),
	},
});

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(CodewireStore, (_params, self) => {
		const account = self.document(AccountDoc);
		const envs = self.document(EnvsDoc);
		const envIndex = self.document(EnvIndexDoc);
		const previews = self.document(PreviewsDoc);
		return {
			account,
			envs,
			previews,
			setAccount: async (next, ctx) => {
				await account.change((draft) => {
					draft.config = next;
					draft.revision += 1;
				}, ctx);
				return next;
			},
			putEnv: async ({ thing, value }, ctx) => {
				await envs.change(
					thing,
					(draft) => {
						Object.assign(draft, value);
					},
					ctx,
				);
				await envIndex.change((draft) => {
					if (!draft.ids.includes(thing)) {
						draft.ids.push(thing);
					}
				}, ctx);
				return value;
			},
			deleteEnv: async ({ thing }, ctx) => {
				await envs.retire(thing, ctx);
				await envIndex.change((draft) => {
					draft.ids = draft.ids.filter((id) => id !== thing);
				}, ctx);
				return null;
			},
			listConfiguredEnvs: async (_args, ctx) => {
				const out: ConfiguredEnv[] = [];
				for (const id of envIndex.value.ids) {
					const rec = await envs.get(id, ctx);
					if (rec && rec.envName) {
						out.push({
							id,
							envName: rec.envName,
							placement: rec.placement,
							region: rec.region,
							state: rec.state,
						});
					}
				}
				return out;
			},
			putPreview: async ({ thing, value }, ctx) => {
				await previews.change(
					thing,
					(draft) => {
						Object.assign(draft, value);
					},
					ctx,
				);
				return value;
			},
			deletePreview: async ({ thing }, ctx) => {
				await previews.retire(thing, ctx);
				return null;
			},
		};
	});
}
