import { Button, Stack, Text } from "@earendil-works/elanor-react";
import { ErrorLine, type ThingSettingsProps, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { CodewireEnvironment } from "../contract.ts";
import { messages } from "../messages.ts";

export function EnvSettings({
	held,
	readOnly,
}: ThingSettingsProps<typeof CodewireEnvironment, ["status", "details"]>) {
	const { details } = held.data;
	const edit = held.can.edit;
	const action = useAction(held);
	const { t } = useMessages(messages);
	const [snapMsg, setSnapMsg] = useState("");

	const canControl = !readOnly && edit !== undefined;

	return (
		<Stack gap="medium">
			<Stack gap="small">
				<Text weight="strong">
					{details.envName} · {details.placement}
					{details.region ? ` (${details.region})` : ""}
				</Text>
				<Text>
					State: <strong>{details.state}</strong>
					{details.cpu || details.memory ? ` · ${details.cpu || "?"} vCPU / ${details.memory || "?"}` : ""}
					{details.profile ? ` · profile: ${details.profile}` : ""}
				</Text>
				{details.envId && <Text>ID: {details.envId}</Text>}
				{details.repo && <Text>Repo: {details.repo}</Text>}
				{details.problem && <ErrorLine text={details.problem.message} />}
			</Stack>

			{canControl && (
				<Stack gap="small">
					<div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
						<Button pending={action.pending} onClick={() => action.run((ctx) => edit.refresh({}, ctx))}>
							{t("refresh")}
						</Button>
						<Button pending={action.pending} onClick={() => action.run((ctx) => edit.start({}, ctx))}>
							{t("start")}
						</Button>
						<Button pending={action.pending} onClick={() => action.run((ctx) => edit.stop({}, ctx))}>
							{t("stop")}
						</Button>
						{details.placement === "cloud" && (
							<>
								<Button pending={action.pending} onClick={() => action.run((ctx) => edit.suspend({}, ctx))}>
									{t("suspend")}
								</Button>
								<Button pending={action.pending} onClick={() => action.run((ctx) => edit.resume({}, ctx))}>
									{t("resume")}
								</Button>
							</>
						)}
						<Button
							pending={action.pending}
							onClick={() =>
								action.run(async (ctx) => {
									const snap = await edit.snapshot({}, ctx);
									setSnapMsg(`Snapshot created: ${snap.name}`);
								})
							}
						>
							{t("snapshot")}
						</Button>
					</div>
					{snapMsg && <Text>{snapMsg}</Text>}
					<ErrorLine text={action.error} />
				</Stack>
			)}
		</Stack>
	);
}
