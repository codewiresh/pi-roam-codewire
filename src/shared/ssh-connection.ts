// Shared SSH + `pi-env` connection helper used by both server (`MachineHosts`) and worker (`MachineEnvs`).

import type { piEnvDaemons, sshConnection } from "@earendil-works/pi-roam/v1/server";
import type { CodewireEnvironmentId } from "../contract.ts";
import type { CodewireTarget } from "../own.ts";

export type CodewireSshConnecting = {
	readonly sshConnection: typeof sshConnection;
	readonly piEnvDaemons: typeof piEnvDaemons;
};

export function filesOf(machine: CodewireEnvironmentId): string {
	return `codewire:${machine}`;
}

export function connectToEnvironment(target: CodewireTarget, deps: CodewireSshConnecting) {
	return deps.sshConnection({
		host: target.host,
		user: target.user,
		knownHostsFile: target.knownHostsFile,
		hostKeyAlias: target.hostKeyAlias,
		configFile: target.configFile,
		binary: deps.piEnvDaemons,
		loginShell: true,
	});
}
