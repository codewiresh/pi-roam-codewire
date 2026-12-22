import { Stack, Text } from "@earendil-works/elanor-react";
import type { InputOf } from "@earendil-works/pi-roam/v1";
import { type MakeProps, type MakeState, useMakeState } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { CodewireEnvironment, Isolation, Placement } from "../contract.ts";

type EnvInput = InputOf<typeof CodewireEnvironment>;

export function EnvMake({ onState, blocked }: MakeProps<EnvInput>) {
	const [mode, setMode] = useState<"create" | "attach">("create");
	const [placement, setPlacement] = useState<Placement>("cloud");
	const [envName, setEnvName] = useState("");
	const [repo, setRepo] = useState("");
	const [preset, setPreset] = useState("");
	const [cpu, setCpu] = useState("");
	const [memory, setMemory] = useState("");
	const [profile, setProfile] = useState("");
	const [isolation, setIsolation] = useState<Isolation>("standard");
	const [idleSuspend, setIdleSuspend] = useState("");

	useMakeState(
		onState,
		(): MakeState<EnvInput> => {
			const trimmed = envName.trim();
			if (!trimmed) {
				return { kind: "missing", line: "Enter an environment name", name: "" };
			}
			const input: EnvInput = {
				mode,
				placement,
				envName: trimmed,
				...(mode === "create" && repo.trim() ? { repo: repo.trim() } : {}),
				...(mode === "create" && preset.trim() ? { preset: preset.trim() } : {}),
				...(mode === "create" && cpu.trim() ? { cpu: cpu.trim() } : {}),
				...(mode === "create" && memory.trim() ? { memory: memory.trim() } : {}),
				...(mode === "create" && profile.trim() ? { profile: profile.trim() } : {}),
				...(mode === "create" && placement === "cloud" ? { isolation } : {}),
				...(mode === "create" && placement === "cloud" && idleSuspend.trim()
					? { idleSuspend: idleSuspend.trim() }
					: {}),
			};
			return { kind: "ready", name: trimmed, input };
		},
		[mode, placement, envName, repo, preset, cpu, memory, profile, isolation, idleSuspend],
	);

	return (
		<Stack gap="small">
			<label style={{ display: "grid", gap: 4 }}>
				<span>Mode</span>
				<select value={mode} disabled={blocked} onChange={(e) => setMode(e.target.value as "create" | "attach")}>
					<option value="create">Create a new Codewire environment</option>
					<option value="attach">Attach an existing Codewire environment</option>
				</select>
			</label>

			<label style={{ display: "grid", gap: 4 }}>
				<span>Placement</span>
				<select value={placement} disabled={blocked} onChange={(e) => setPlacement(e.target.value as Placement)}>
					<option value="cloud">Cloud Sandbox (--cloud)</option>
					<option value="local">Local VM (--local)</option>
				</select>
			</label>

			<label style={{ display: "grid", gap: 4 }}>
				<span>Environment name</span>
				<input
					type="text"
					value={envName}
					disabled={blocked}
					onChange={(e) => setEnvName(e.target.value)}
					placeholder="my-sandbox"
				/>
			</label>

			{mode === "create" && (
				<>
					<label style={{ display: "grid", gap: 4 }}>
						<span>Git repository URL (optional)</span>
						<input
							type="text"
							value={repo}
							disabled={blocked}
							onChange={(e) => setRepo(e.target.value)}
							placeholder="https://github.com/org/repo"
						/>
					</label>
					<label style={{ display: "grid", gap: 4 }}>
						<span>Preset (optional, e.g. node, rust, go, python)</span>
						<input
							type="text"
							value={preset}
							disabled={blocked}
							onChange={(e) => setPreset(e.target.value)}
							placeholder="default image"
						/>
					</label>
					<div style={{ display: "flex", gap: 8 }}>
						<label style={{ display: "grid", gap: 4, flex: 1 }}>
							<span>CPU (optional)</span>
							<input
								type="text"
								value={cpu}
								disabled={blocked}
								onChange={(e) => setCpu(e.target.value)}
								placeholder="default"
							/>
						</label>
						<label style={{ display: "grid", gap: 4, flex: 1 }}>
							<span>Memory (optional)</span>
							<input
								type="text"
								value={memory}
								disabled={blocked}
								onChange={(e) => setMemory(e.target.value)}
								placeholder="default"
							/>
						</label>
					</div>
					<label style={{ display: "grid", gap: 4 }}>
						<span>Credential profile (optional — keys never enter the VM)</span>
						<input
							type="text"
							value={profile}
							disabled={blocked}
							onChange={(e) => setProfile(e.target.value)}
							placeholder="default"
						/>
					</label>
					{placement === "cloud" && (
						<>
							<label style={{ display: "grid", gap: 4 }}>
								<span>Isolation</span>
								<select
									value={isolation}
									disabled={blocked}
									onChange={(e) => setIsolation(e.target.value as Isolation)}
								>
									<option value="standard">Standard VM</option>
									<option value="gvisor">gVisor</option>
									<option value="confidential">Confidential VM</option>
								</select>
							</label>
							<label style={{ display: "grid", gap: 4 }}>
								<span>Idle suspend (optional, e.g. 30m, 2h, off)</span>
								<input
									type="text"
									value={idleSuspend}
									disabled={blocked}
									onChange={(e) => setIdleSuspend(e.target.value)}
									placeholder="default"
								/>
							</label>
						</>
					)}
				</>
			)}
			<Text>
				Credentials stay in Codewire&apos;s proxy; Pi Roam connects over <code>cw shell --stdio</code>.
			</Text>
		</Stack>
	);
}
