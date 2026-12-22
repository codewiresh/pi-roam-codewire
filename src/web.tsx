// Web facet of `codewire.environments`: registers CodewireAccount, CodewireEnvironment, and CodewirePreview UI.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CloudIcon, ComputerIcon, OpenInFullIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodewireAccount, CodewireEnvironment, CodewirePreview, CodewirePreviewView } from "./contract.ts";
import { messages } from "./messages.ts";
import { AccountSettings } from "./web/account-settings.tsx";
import { EnvMake } from "./web/env-make.tsx";
import { EnvSettings } from "./web/env-settings.tsx";
import { PreviewMake } from "./web/preview-make.tsx";
import { PreviewScreen } from "./web/preview-view.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, CodewireAccount, {
		title: messages.message("accountTitle"),
		icon: CloudIcon,
		views: [],
		configuration: true,
		settings: { component: AccountSettings, read: ["config", "status", "discovered"] },
	});
	thingPage(self, CodewireEnvironment, {
		title: messages.message("envTitle"),
		icon: ComputerIcon,
		views: [],
		configuration: true,
		make: { component: EnvMake },
		settings: { component: EnvSettings, read: ["status", "details"] },
	});
	thingPage(self, CodewirePreview, {
		title: messages.message("previewTitle"),
		icon: OpenInFullIcon,
		make: { component: PreviewMake },
		views: [
			{
				id: CodewirePreviewView,
				title: messages.message("previewViewTitle"),
				area: "main",
				component: PreviewScreen,
				read: ["details"],
				keepMounted: true,
			},
		],
	});
	self.contribute(Translations, messages.translations);
});
