// `ForwardCarriers` contribution for `CodewireEnvironment`, backing Pi Roam Port Forwards with `cw ports`.

import {
	BACKGROUND_CONTEXT,
	type Context,
	type FollowObserver,
	type PersonId,
	type PiRoamPrincipal,
	type Self,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import type { Forward, ForwardId, MachineForwards, Opened } from "@earendil-works/pi-roam/v1/ports";
import { type ForwardCarrier, ForwardCarriers } from "@earendil-works/pi-roam/v1/server/ports";
import { CodewireEnvironment, type CodewireEnvironmentId } from "../contract.ts";
import { CodewireAccess } from "./access.ts";

const NOTHING_YET = Symbol("nothing-yet");

type Followed = {
	value: MachineForwards | typeof NOTHING_YET;
	readonly observers: Set<FollowObserver<unknown>>;
	asked: Promise<void>;
};

// ForwardId must match `^[a-z0-9]{1,24}$` (no hyphens).
function forwardIdOf(port: number): ForwardId {
	return `cwp${port}` as ForwardId;
}

function portOfForwardId(id: ForwardId): number {
	const m = /^cwp(\d+)$/.exec(String(id));
	return m ? Number(m[1]) : 0;
}

export function serveCodewireForwards(self: Self<PiRoamPrincipal>): void {
	const access = self.get(CodewireAccess, {});
	const followed = new Map<MachineId, Followed>();
	const openedBy = new Map<string, Opened>();

	const openedKey = (machine: MachineId, port: number) => `${machine}:${port}`;
	const fallbackOpened = (): Opened => ({ kind: "person", person: "owner" as PersonId });

	const read = async (machine: MachineId, context: Context): Promise<MachineForwards> => {
		try {
			const list = await access.listPorts({ machine: machine as CodewireEnvironmentId }, context);
			const forwards: Forward[] = list.map((p) => ({
				id: forwardIdOf(p.port),
				port: p.port,
				name: p.label || `port-${p.port}`,
				url: p.url,
				public: p.access === "public",
				opened: openedBy.get(openedKey(machine, p.port)) ?? fallbackOpened(),
			}));
			return { status: "ready", forwards };
		} catch {
			return { status: "unavailable", forwards: [] };
		}
	};

	const publish = (machine: MachineId, next: MachineForwards) => {
		const entry = followed.get(machine);
		if (!entry) return;
		entry.value = next;
		const ops = [
			["s", ["status"], next.status],
			["s", ["forwards"], next.forwards],
		] as const;
		const call = { kind: "value", value: next, ops, retired: false } as const;
		for (const observer of entry.observers) observer.advance(call, BACKGROUND_CONTEXT);
	};

	const carrier: ForwardCarrier = {
		kind: CodewireEnvironment.name,
		follow: async (machine, observer, context) => {
			let entry = followed.get(machine);
			if (!entry) {
				const made: Followed = { value: NOTHING_YET, observers: new Set(), asked: Promise.resolve() };
				made.asked = read(machine, context).then(
					(value) => {
						made.value = value;
					},
					(error: unknown) => {
						if (followed.get(machine) === made) followed.delete(machine);
						throw error;
					},
				);
				followed.set(machine, made);
				entry = made;
			}
			await entry.asked;
			entry.observers.add(observer);
			return {
				value: entry.value as MachineForwards,
				detach: () => {
					entry.observers.delete(observer);
					if (entry.observers.size === 0) followed.delete(machine);
				},
			};
		},
		read,
		open: async (machine, request, context) => {
			openedBy.set(openedKey(machine, request.port), request.opened);
			const mapped = await access.publishPort(
				{
					machine: machine as CodewireEnvironmentId,
					port: request.port,
					label: request.name || `port-${request.port}`,
					access: request.public ? "public" : "creator",
				},
				context,
			);
			const next = await read(machine, context);
			publish(machine, next);
			return {
				id: forwardIdOf(mapped.port),
				port: mapped.port,
				name: mapped.label,
				url: mapped.url,
				public: mapped.access === "public",
				opened: request.opened,
			};
		},
		setPublic: async (machine, request, context) => {
			const port = portOfForwardId(request.forward);
			const mapped = await access.publishPort(
				{
					machine: machine as CodewireEnvironmentId,
					port,
					access: request.public ? "public" : "creator",
				},
				context,
			);
			const next = await read(machine, context);
			publish(machine, next);
			return {
				id: forwardIdOf(mapped.port),
				port: mapped.port,
				name: mapped.label,
				url: mapped.url,
				public: mapped.access === "public",
				opened: openedBy.get(openedKey(machine, mapped.port)) ?? fallbackOpened(),
			};
		},
		close: async (machine, forward, context) => {
			const port = portOfForwardId(forward);
			if (port > 0) {
				openedBy.delete(openedKey(machine, port));
				await access.unpublishPort({ machine: machine as CodewireEnvironmentId, port }, context);
			}
			const next = await read(machine, context);
			publish(machine, next);
		},
	};

	self.contribute(ForwardCarriers, [carrier]);
}
