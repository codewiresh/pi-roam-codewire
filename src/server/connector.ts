// Server-side `MachineConnector` for `CodewireEnvironment` (`MachineHosts`):
// connects `pi-env` over Codewire's SSH transport, providing Files, keptTerminals, uploads, and `pi-env http` fetch.

import type { Context, FolderPath } from "@earendil-works/pi-roam/v1";
import {
	connectionFetch,
	piEnvDaemons,
	placedFolder,
	RemoteExecutionEnv,
	remoteUploadsDir,
	sshConnection,
} from "@earendil-works/pi-roam/v1/server";
import {
	keptTerminals,
	type MachineConnection,
	type MachineConnector,
} from "@earendil-works/pi-roam/v1/server/environments";
import { CodewireEnvironment, type CodewireEnvironmentId } from "../contract.ts";
import { connectToEnvironment, filesOf } from "../shared/ssh-connection.ts";
import type { CodewireAccessRef } from "./access.ts";
import { problemOf } from "./problems.ts";

export function codewireConnector(access: CodewireAccessRef): MachineConnector {
	return {
		kind: CodewireEnvironment.name,
		connect: (machine, context) => connectEnv(access, machine as CodewireEnvironmentId, context),
	};
}

const ROOT = "/";

async function connectEnv(
	access: CodewireAccessRef,
	machine: CodewireEnvironmentId,
	context: Context,
): Promise<MachineConnection> {
	const target = await access.prepareTarget({ machine }, context);
	const { revision } = target;
	let opened: ReturnType<typeof connectToEnvironment> | undefined;
	let home: FolderPath;
	let uploads: string;
	let env: RemoteExecutionEnv;
	try {
		opened = connectToEnvironment(target, { sshConnection, piEnvDaemons });
		const info = await opened.connection.info(context.abortSignal);
		uploads = remoteUploadsDir(info);
		env = new RemoteExecutionEnv({ connection: opened.connection, id: filesOf(machine), cwd: ROOT });
		const placed = await placedFolder(env, info.home, context);
		if (!placed.ok) throw placed.error;
		home = placed.value;
	} catch (error) {
		opened?.connection.close();
		await access.reportProblem({ machine, revision, problem: problemOf(error) }, context);
		throw error;
	}
	await access.reportProblem({ machine, revision, problem: null }, context);
	const { connection } = opened;
	const terminals = keptTerminals(connection);
	const http = connectionFetch(connection);
	return {
		host: { env, hidden: [], platform: "posix", home, uploads, terminals, fetch: http.fetch },
		close: () => {
			http.close();
			connection.close();
		},
	};
}
