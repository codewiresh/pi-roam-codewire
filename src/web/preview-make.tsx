import { Button, Stack } from "@earendil-works/elanor-react";
import type { InputOf } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	type MakeProps,
	type MakeState,
	useAction,
	useHeld,
	useMakeState,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import type { CodewireEnvironmentId, CodewirePreview, PreviewAccess } from "../contract.ts";
import { CodewireDiscovery, type ConfiguredEnv } from "../own.ts";

type PreviewInput = InputOf<typeof CodewirePreview>;
const NO_READ = [] as const;

export function PreviewMake({ onState, blocked }: MakeProps<PreviewInput>) {
	const [envId, setEnvId] = useState("");
	const [portText, setPortText] = useState("3000");
	const [path, setPath] = useState("/");
	const [access, setAccess] = useState<PreviewAccess>("creator");

	const discovery = useHeld(CodewireDiscovery, {}, NO_READ);
	const discoveryRef = discovery.kind === "ready" ? discovery.held : undefined;
	const loadAction = useAction(discoveryRef);
	const [envs, setEnvs] = useState<ConfiguredEnv[]>([]);
	const [loadedOnce, setLoadedOnce] = useState(false);

	useEffect(() => {
		if (!discoveryRef || loadedOnce || loadAction.pending) return;
		setLoadedOnce(true);
		void loadAction.run(async (ctx) => {
			const list = await discoveryRef.plain.listConfigured(ctx);
			setEnvs(list);
			if (!envId && list.length > 0) {
				const first = list[0];
				if (first) setEnvId(first.id);
			}
		});
	}, [discoveryRef, loadedOnce]);

	useMakeState(
		onState,
		(): MakeState<PreviewInput> => {
			const port = Number.parseInt(portText, 10);
			if (!envId.trim()) {
				return { kind: "missing", line: "Select a Codewire environment", name: "" };
			}
			if (!Number.isFinite(port) || port < 1 || port > 65535) {
				return { kind: "missing", line: "Enter a valid port (1-65535)", name: "" };
			}
			return {
				kind: "ready",
				name: `Preview :${port}`,
				input: {
					env: envId.trim() as CodewireEnvironmentId,
					port,
					path: path.trim() || "/",
					access,
				},
			};
		},
		[envId, portText, path, access],
	);

	return (
		<Stack gap="small">
			<div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
				<label style={{ display: "grid", gap: 4, flex: 1 }}>
					<span>Codewire Environment</span>
					<select
						value={envs.some((e) => e.id === envId) ? envId : ""}
						disabled={blocked || loadAction.pending}
						onChange={(e) => {
							if (e.target.value) setEnvId(e.target.value);
						}}
					>
						<option value="">
							{loadAction.pending
								? "Loading Codewire environments…"
								: envs.length > 0
									? "Select an environment…"
									: "No Codewire environments added yet"}
						</option>
						{envs.map((e) => (
							<option key={e.id} value={e.id}>
								{e.envName} · {e.placement}
								{e.region ? ` (${e.region})` : ""} · {e.state}
							</option>
						))}
					</select>
				</label>
				{discoveryRef && (
					<Button
						pending={loadAction.pending}
						disabled={blocked}
						onClick={() =>
							loadAction.run(async (ctx) => {
								const list = await discoveryRef.plain.listConfigured(ctx);
								setEnvs(list);
								if (!envId && list.length > 0 && list[0]) {
									setEnvId(list[0].id);
								}
							})
						}
					>
						Refresh
					</Button>
				)}
			</div>
			<ErrorLine text={loadAction.error} />
			{envs.length === 0 && (
				<label style={{ display: "grid", gap: 4 }}>
					<span>Environment name or ID</span>
					<input
						type="text"
						value={envId}
						disabled={blocked}
						onChange={(e) => setEnvId(e.target.value)}
						placeholder="sketch-vm"
					/>
				</label>
			)}
			<label style={{ display: "grid", gap: 4 }}>
				<span>Port</span>
				<input
					type="number"
					min={1}
					max={65535}
					value={portText}
					disabled={blocked}
					onChange={(e) => setPortText(e.target.value)}
				/>
			</label>
			<label style={{ display: "grid", gap: 4 }}>
				<span>Path</span>
				<input type="text" value={path} disabled={blocked} onChange={(e) => setPath(e.target.value)} placeholder="/" />
			</label>
			<label style={{ display: "grid", gap: 4 }}>
				<span>Access (cloud)</span>
				<select value={access} disabled={blocked} onChange={(e) => setAccess(e.target.value as PreviewAccess)}>
					<option value="creator">Creator only</option>
					<option value="org_members">Organization members</option>
					<option value="public">Public</option>
				</select>
			</label>
		</Stack>
	);
}
