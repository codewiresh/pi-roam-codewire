// Server facet of `codewire.environments`:
// serves store, coordinator, CodewireAccount, CodewireEnvironment, CodewirePreview,
// worker targets, `MachineHosts` connector (`cw` SSH + `pi-env`), `ForwardCarriers` (`cw ports`),
// and CSP `frame-src` for live Codewire Preview panes (`https://*.cwpreview.sh`).

import { contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { Http } from "@earendil-works/pi-roam/v1/server";
import { MachineHosts } from "@earendil-works/pi-roam/v1/server/environments";
import { codewirePlugin } from "./plugin.ts";
import { CodewireAccess, serveAccess } from "./server/access.ts";
import { serveAccount } from "./server/account.ts";
import { codewireConnector } from "./server/connector.ts";
import { serveEnvironment } from "./server/environment.ts";
import { serveCodewireForwards } from "./server/forwards.ts";
import { servePreview } from "./server/preview.ts";
import { serveStore } from "./server/store.ts";
import { serveTargets } from "./server/targets.ts";

const CODEWIRE_CSP: Readonly<Record<string, readonly string[]>> = {
	"frame-src": ["https://*.cwpreview.sh", "http://127.0.0.1:*", "http://localhost:*"],
};

export default defineFacet((host) => {
	serveStore(host);
	serveAccess(host);
	serveAccount(host);
	serveEnvironment(host);
	servePreview(host);
	serveTargets(host);
	contribute(host, codewirePlugin.id("preview-csp"), (self) => {
		self.contribute(Http, { csp: CODEWIRE_CSP, routes: {} });
	});
	contribute(host, codewirePlugin.id("connector"), (self) => {
		self.contribute(MachineHosts, codewireConnector(self.get(CodewireAccess, {})));
	});
	contribute(host, codewirePlugin.id("forwards"), (self) => {
		serveCodewireForwards(self);
	});
});
