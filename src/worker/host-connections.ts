// Session worker's `pi-env` SSH connections for `CodewireEnvironment` (`MachineEnvs`).

import type { Context, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type {
	Connection,
	ConnectionFetch,
	connectionFetch,
	ExecutionEnv,
	openProcess,
	RemoteExecutionEnv,
	RemoteInfo,
} from "@earendil-works/pi-roam/v1/worker";
import type { MachineProcess, MachineProcessOptions } from "@earendil-works/pi-roam/v1/worker/environments";
import type { HarnessLocation } from "@earendil-works/pi-roam/v1/worker/harness";
import type { CodewireEnvironmentId } from "../contract.ts";
import type { CodewireTarget } from "../own.ts";
import { type CodewireSshConnecting, connectToEnvironment, filesOf } from "../shared/ssh-connection.ts";

export type EnvConnecting = CodewireSshConnecting & {
	readonly lookup: (
		machine: CodewireEnvironmentId,
		workspace: WorkspaceId,
		context: Context,
	) => Promise<CodewireTarget>;
	readonly RemoteExecutionEnv: typeof RemoteExecutionEnv;
	readonly openProcess: typeof openProcess;
	readonly connectionFetch: typeof connectionFetch;
};

type Kept = {
	readonly target: CodewireTarget;
	readonly connection: Connection;
	readonly http: ConnectionFetch;
};

export class EnvConnections {
	readonly #connecting: EnvConnecting;
	readonly #kept = new Map<CodewireEnvironmentId, Kept>();
	#closed = false;

	constructor(connecting: EnvConnecting) {
		this.#connecting = connecting;
	}

	async env(
		machine: CodewireEnvironmentId,
		workspace: WorkspaceId,
		location: HarnessLocation,
		context: Context,
	): Promise<ExecutionEnv> {
		const { connection } = await this.#connected(machine, workspace, context);
		return new this.#connecting.RemoteExecutionEnv({ connection, id: filesOf(machine), cwd: location.folder });
	}

	async process(
		machine: CodewireEnvironmentId,
		workspace: WorkspaceId,
		location: HarnessLocation,
		options: MachineProcessOptions,
		context: Context,
	): Promise<MachineProcess> {
		const { connection } = await this.#connected(machine, workspace, context);
		return this.#connecting.openProcess(connection, { ...options, cwd: location.folder });
	}

	async fetch(
		machine: CodewireEnvironmentId,
		workspace: WorkspaceId,
		input: string | URL | Request,
		init: RequestInit | undefined,
		context: Context,
	): Promise<Response> {
		const { http } = await this.#connected(machine, workspace, context);
		return http.fetch(input, init);
	}

	async info(machine: CodewireEnvironmentId, workspace: WorkspaceId, context: Context): Promise<RemoteInfo> {
		const { connection } = await this.#connected(machine, workspace, context);
		return connection.info(context.abortSignal);
	}

	close(): void {
		this.#closed = true;
		for (const kept of this.#kept.values()) {
			kept.http.close();
			kept.connection.close();
		}
		this.#kept.clear();
	}

	async #connected(machine: CodewireEnvironmentId, workspace: WorkspaceId, context: Context): Promise<Kept> {
		const target = await this.#connecting.lookup(machine, workspace, context);
		if (this.#closed) throw new Error("codewire: worker SSH connections closed");
		const kept = this.#kept.get(machine);
		if (kept && kept.target.revision === target.revision && kept.target.host === target.host) {
			return kept;
		}
		if (kept) {
			kept.http.close();
			kept.connection.close();
		}
		const { connection } = connectToEnvironment(target, this.#connecting);
		const next: Kept = { target, connection, http: this.#connecting.connectionFetch(connection) };
		this.#kept.set(machine, next);
		return next;
	}
}
