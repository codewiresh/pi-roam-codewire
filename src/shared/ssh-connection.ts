// Shared SSH + `pi-env` connection helper used by both server (`MachineHosts`) and worker (`MachineEnvs`).

import type { PiEnvDaemons, RemotePlatform, SshConnectOptions, sshConnection } from "@earendil-works/pi-roam/v1/worker";
import type { CodewireEnvironmentId } from "../contract.ts";
import type { CodewireTarget } from "../own.ts";

export type CodewireSshConnecting = {
	readonly sshConnection: typeof sshConnection;
	readonly piEnvDaemons: () => PiEnvDaemons;
};

export function filesOf(machine: CodewireEnvironmentId): string {
	return `codewire:${machine}`;
}

function daemonOf(remote: RemotePlatform, daemons: PiEnvDaemons): string {
	const daemon = daemons.for(remote);
	if (daemon === undefined) {
		throw new Error(`codewire: no pi-env daemon for ${remote.platform}-${remote.arch} here`);
	}
	return daemon;
}

export function connectToEnvironment(target: CodewireTarget, deps: CodewireSshConnecting) {
	const options: SshConnectOptions = {
		host: target.host,
		user: target.user,
		knownHostsFile: target.knownHostsFile,
		hostKeyAlias: target.hostKeyAlias,
		configFile: target.configFile,
		binary: (remote) => daemonOf(remote, deps.piEnvDaemons()),
		loginShell: true,
	};
	return deps.sshConnection(options);
}
