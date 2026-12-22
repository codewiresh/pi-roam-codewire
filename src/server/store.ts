// Persistent Chord documents for `codewire.environments`.

import {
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
		putPreview: method(obj({ thing: CodewirePreviewId, value: StoredPreviewDoc }), StoredPreviewDoc),
		deletePreview: method(obj({ thing: CodewirePreviewId }), nul()),
	},
});

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(CodewireStore, (_params, self) => {
		const account = self.document(AccountDoc);
		const envs = self.document(EnvsDoc);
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
				return value;
			},
			deleteEnv: async ({ thing }, ctx) => {
				await envs.retire(thing, ctx);
				return null;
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
