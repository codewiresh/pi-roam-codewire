import { Stack } from "@earendil-works/elanor-react";
import type { InputOf } from "@earendil-works/pi-roam/v1";
import { type MakeProps, type MakeState, useMakeState } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { CodewireEnvironmentId, CodewirePreview, PreviewAccess } from "../contract.ts";

type PreviewInput = InputOf<typeof CodewirePreview>;

export function PreviewMake({ onState, blocked }: MakeProps<PreviewInput>) {
	const [envId, setEnvId] = useState("");
	const [portText, setPortText] = useState("3000");
	const [path, setPath] = useState("/");
	const [access, setAccess] = useState<PreviewAccess>("creator");

	useMakeState(
		onState,
		(): MakeState<PreviewInput> => {
			const port = Number.parseInt(portText, 10);
			if (!envId.trim()) {
				return { kind: "missing", line: "Enter a Codewire environment ID", name: "" };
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
			<label style={{ display: "grid", gap: 4 }}>
				<span>Codewire Environment thing ID</span>
				<input
					type="text"
					value={envId}
					disabled={blocked}
					onChange={(e) => setEnvId(e.target.value)}
					placeholder="Codewire environment id"
				/>
			</label>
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
