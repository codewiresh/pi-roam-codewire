import { Button, Stack, Text } from "@earendil-works/elanor-react";
import {
	ErrorLine,
	type ThingSettingsProps,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import type { CodewireAccount, Placement, PreviewAccess } from "../contract.ts";
import { messages } from "../messages.ts";

export function AccountSettings({
	held,
	readOnly,
}: ThingSettingsProps<typeof CodewireAccount, ["config", "status", "discovered"]>) {
	const { config, status, discovered } = held.data;
	const manage = held.can.manage;
	const saveAction = useAction(held);
	const checkAction = useAction(held);
	const { t } = useMessages(messages);

	const [cwBinary, setCwBinary] = useState(config.cwBinary);
	const [server, setServer] = useState(config.server);
	const [org, setOrg] = useState(config.org);
	const [defaultPlacement, setDefaultPlacement] = useState<Placement>(config.defaultPlacement);
	const [defaultRegion, setDefaultRegion] = useState(config.defaultRegion);
	const [defaultCpu, setDefaultCpu] = useState(config.defaultCpu);
	const [defaultMemory, setDefaultMemory] = useState(config.defaultMemory);
	const [defaultProfile, setDefaultProfile] = useState(config.defaultProfile);
	const [defaultIdleSuspend, setDefaultIdleSuspend] = useState(config.defaultIdleSuspend);
	const [defaultPreviewAccess, setDefaultPreviewAccess] = useState<PreviewAccess>(config.defaultPreviewAccess);

	useEffect(() => {
		setCwBinary(config.cwBinary);
		setServer(config.server);
		setOrg(config.org);
		setDefaultPlacement(config.defaultPlacement);
		setDefaultRegion(config.defaultRegion);
		setDefaultCpu(config.defaultCpu);
		setDefaultMemory(config.defaultMemory);
		setDefaultProfile(config.defaultProfile);
		setDefaultIdleSuspend(config.defaultIdleSuspend);
		setDefaultPreviewAccess(config.defaultPreviewAccess);
	}, [config]);

	useEffect(() => {
		if (!readOnly && manage !== undefined && !status.checkedAt && !checkAction.pending) {
			void checkAction.run((ctx) => manage.check({}, ctx));
		}
	}, [readOnly, manage, status.checkedAt]);

	const disabled = readOnly || manage === undefined || saveAction.pending;

	return (
		<Stack gap="medium">
			<Stack gap="small">
				<Text weight="strong">Connection</Text>
				<Text>
					{status.ok ? `Connected · ${status.summary}` : status.summary}
					{status.checkedAt ? ` (checked ${status.checkedAt.slice(0, 19).replace("T", " ")}Z)` : ""}
				</Text>
				{status.problem && <ErrorLine text={status.problem.message} />}
				{manage !== undefined && !readOnly && (
					<div>
						<Button
							pending={checkAction.pending}
							onClick={() => checkAction.run((ctx) => manage.check({}, ctx))}
						>
							{checkAction.pending ? t("checking") : t("checkConnection")}
						</Button>
					</div>
				)}
				<ErrorLine text={checkAction.error} />
			</Stack>

			<Stack gap="small">
				<Text weight="strong">CLI &amp; Defaults</Text>
				<label style={{ display: "grid", gap: 4 }}>
					<span>cw binary</span>
					<input
						type="text"
						value={cwBinary}
						disabled={disabled}
						onChange={(e) => setCwBinary(e.target.value)}
						placeholder="cw"
					/>
				</label>
				<label style={{ display: "grid", gap: 4 }}>
					<span>Server override (optional, e.g. dev or prod)</span>
					<input
						type="text"
						value={server}
						disabled={disabled}
						onChange={(e) => setServer(e.target.value)}
						placeholder="default"
					/>
				</label>
				<label style={{ display: "grid", gap: 4 }}>
					<span>Organization override (optional)</span>
					<input
						type="text"
						value={org}
						disabled={disabled}
						onChange={(e) => setOrg(e.target.value)}
						placeholder="default"
					/>
				</label>
				<label style={{ display: "grid", gap: 4 }}>
					<span>Default placement</span>
					<select
						value={defaultPlacement}
						disabled={disabled}
						onChange={(e) => setDefaultPlacement(e.target.value as Placement)}
					>
						<option value="cloud">Cloud Sandbox (--cloud)</option>
						<option value="local">Local VM (--local)</option>
					</select>
				</label>
				<label style={{ display: "grid", gap: 4 }}>
					<span>Default cloud region (optional, e.g. eu, us)</span>
					<input
						type="text"
						value={defaultRegion}
						disabled={disabled}
						onChange={(e) => setDefaultRegion(e.target.value)}
						placeholder="eu"
					/>
				</label>
				<label style={{ display: "grid", gap: 4 }}>
					<span>Default CPU / Memory</span>
					<div style={{ display: "flex", gap: 8 }}>
						<input
							type="text"
							value={defaultCpu}
							disabled={disabled}
							onChange={(e) => setDefaultCpu(e.target.value)}
							placeholder="4"
						/>
						<input
							type="text"
							value={defaultMemory}
							disabled={disabled}
							onChange={(e) => setDefaultMemory(e.target.value)}
							placeholder="8GB"
						/>
					</div>
				</label>
				<label style={{ display: "grid", gap: 4 }}>
					<span>Default credential profile (keys stay in Codewire proxy)</span>
					<input
						type="text"
						value={defaultProfile}
						disabled={disabled}
						onChange={(e) => setDefaultProfile(e.target.value)}
						placeholder="default"
					/>
				</label>
				<label style={{ display: "grid", gap: 4 }}>
					<span>Default cloud idle-suspend (e.g. 30m, 2h, off)</span>
					<input
						type="text"
						value={defaultIdleSuspend}
						disabled={disabled}
						onChange={(e) => setDefaultIdleSuspend(e.target.value)}
						placeholder="30m"
					/>
				</label>
				<label style={{ display: "grid", gap: 4 }}>
					<span>Default preview access</span>
					<select
						value={defaultPreviewAccess}
						disabled={disabled}
						onChange={(e) => setDefaultPreviewAccess(e.target.value as PreviewAccess)}
					>
						<option value="creator">Creator only (private)</option>
						<option value="org_members">Organization members</option>
						<option value="public">Public link</option>
					</select>
				</label>

				{manage !== undefined && !readOnly && (
					<div>
						<Button
							pending={saveAction.pending}
							onClick={() =>
								saveAction.run((ctx) =>
									manage.updateConfig(
										{
											cwBinary,
											server,
											org,
											defaultPlacement,
											defaultRegion,
											defaultCpu,
											defaultMemory,
											defaultProfile,
											defaultIdleSuspend,
											defaultPreviewAccess,
										},
										ctx,
									),
								)
							}
						>
							{saveAction.pending ? t("saving") : t("save")}
						</Button>
					</div>
				)}
				<ErrorLine text={saveAction.error} />
			</Stack>

			{discovered.length > 0 && (
				<Stack gap="small">
					<Text weight="strong">Discovered environments ({discovered.length})</Text>
					{discovered.map((env) => (
						<Text key={`${env.placement}:${env.name}`}>
							{env.name} · {env.placement}
							{env.region ? ` (${env.region})` : ""} · {env.state}
						</Text>
					))}
				</Stack>
			)}
		</Stack>
	);
}
