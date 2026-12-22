import { Button, Stack, Text } from "@earendil-works/elanor-react";
import { ErrorLine, type ThingViewProps, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import type { CodewirePreview } from "../contract.ts";
import { messages } from "../messages.ts";

export function PreviewScreen({ held }: ThingViewProps<typeof CodewirePreview, ["details"]>) {
	const { details } = held.data;
	const open = held.can.open;
	const action = useAction(held);
	const { t } = useMessages(messages);
	const [pathInput, setPathInput] = useState(details.path);
	const [reloadKey, setReloadKey] = useState(0);

	useEffect(() => {
		setPathInput(details.path);
	}, [details.path]);

	return (
		<div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 400, gap: 8 }}>
			<div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 8px" }}>
				<Text weight="strong">:{details.port}</Text>
				<input
					type="text"
					value={pathInput}
					onChange={(e) => setPathInput(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" && open) {
							action.run((ctx) => open.setPath({ path: pathInput }, ctx));
						}
					}}
					style={{ flex: 1 }}
					placeholder="/"
				/>
				<Button
					pending={action.pending}
					onClick={() => {
						if (open) {
							action.run(async (ctx) => {
								await open.refresh({}, ctx);
								setReloadKey((k) => k + 1);
							});
						} else {
							setReloadKey((k) => k + 1);
						}
					}}
				>
					{t("reload")}
				</Button>
				{details.url && (
					<a href={details.url} target="_blank" rel="noreferrer">
						{t("openInTab")}
					</a>
				)}
			</div>

			{details.problem && <ErrorLine text={details.problem.message} />}
			<ErrorLine text={action.error} />

			{details.url ? (
				<iframe
					key={`${details.url}:${reloadKey}`}
					src={details.url}
					title={`Codewire Preview :${details.port}`}
					style={{ flex: 1, width: "100%", border: "1px solid var(--border, #333)", borderRadius: 6 }}
				/>
			) : (
				<Stack gap="small">
					<Text>No preview URL available yet. Start your server in the environment and click Reload.</Text>
				</Stack>
			)}
		</div>
	);
}
