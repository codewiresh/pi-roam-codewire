// Typed wrapper around the `cw` CLI (uses `execFile`, never a shell).

import { execFile } from "node:child_process";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { AccountConfig, DiscoveredEnv, Isolation, Placement, PreviewAccess } from "../contract.ts";

const execFileAsync = promisify(execFile);

const DEFAULT_TIMEOUT_MS = 120_000;

export type CwPortMapping = {
	readonly port: number;
	readonly label: string;
	readonly access: PreviewAccess;
	readonly url: string;
};

export type CwCreateInput = {
	readonly placement: Placement;
	readonly name: string;
	readonly repo?: string;
	readonly preset?: string;
	readonly region?: string;
	readonly cpu?: string;
	readonly memory?: string;
	readonly disk?: string;
	readonly profile?: string;
	readonly noProfile?: boolean;
	readonly isolation?: Isolation;
	readonly idleSuspend?: string;
	readonly snapshot?: string;
};

export type CwInfo = {
	readonly name: string;
	readonly id: string;
	readonly placement: Placement;
	readonly state: string;
	readonly region: string;
	readonly cpu: string;
	readonly memory: string;
	readonly profile: string;
};

function cwBin(config: AccountConfig): string {
	return config.cwBinary.trim() || "cw";
}

function globalFlags(config: AccountConfig): string[] {
	const args: string[] = [];
	if (config.server.trim()) args.push("--server", config.server.trim());
	return args;
}

function placementFlag(placement: Placement): string {
	return placement === "local" ? "--local" : "--cloud";
}

function safePathEnv(): NodeJS.ProcessEnv {
	const home = homedir();
	const current = process.env.PATH ?? "";
	const extras = [join(home, ".local/bin"), "/usr/local/bin", "/opt/homebrew/bin"];
	const parts = current.split(":").filter(Boolean);
	for (const p of extras) {
		if (!parts.includes(p)) parts.push(p);
	}
	return { ...process.env, PATH: parts.join(":") };
}

export async function runCw(
	config: AccountConfig,
	args: readonly string[],
	options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<{ stdout: string; stderr: string }> {
	const bin = cwBin(config);
	try {
		const res = await execFileAsync(bin, [...globalFlags(config), ...args], {
			timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
			maxBuffer: 8 * 1024 * 1024,
			env: safePathEnv(),
			signal: options.signal,
		});
		return { stdout: res.stdout, stderr: res.stderr };
	} catch (err: unknown) {
		const e = err as { code?: string; stderr?: string; stdout?: string; message?: string };
		if (e.code === "ENOENT") {
			throw new Error(
				`Codewire CLI ("${bin}") was not found on PATH. Install it from https://codewire.sh/install.sh or set its path in Global → Codewire.`,
			);
		}
		const detail = (e.stderr || e.stdout || e.message || "cw command failed").trim();
		throw new Error(detail.split("\n").slice(-6).join("\n"));
	}
}

export async function cwVersion(config: AccountConfig, signal?: AbortSignal): Promise<string> {
	const { stdout } = await runCw(config, ["--version"], { timeoutMs: 10_000, signal });
	return stdout.trim();
}

export async function cwList(
	config: AccountConfig,
	placement?: Placement,
	signal?: AbortSignal,
): Promise<DiscoveredEnv[]> {
	const args = ["ls", "--output", "json"];
	if (placement) args.push(placementFlag(placement));
	if (config.org.trim()) args.push("--org", config.org.trim());
	const { stdout } = await runCw(config, args, { timeoutMs: 20_000, signal });
	const raw = JSON.parse(stdout || "[]") as Array<Record<string, unknown>>;
	return raw.map((item) => {
		const p = String(item.placement ?? "").toLowerCase();
		const resolvedPlacement: Placement = p === "local" ? "local" : "cloud";
		return {
			name: String(item.name ?? item.environment ?? ""),
			id: String(item.id ?? item.environment_id ?? ""),
			placement: resolvedPlacement,
			state: String(item.state ?? (item.running ? "running" : "stopped")),
			region: String(item.region ?? ""),
		};
	});
}

export async function cwInfo(
	config: AccountConfig,
	placement: Placement,
	name: string,
	signal?: AbortSignal,
): Promise<CwInfo> {
	const args = ["info", placementFlag(placement), name, "--output", "json"];
	try {
		const { stdout } = await runCw(config, args, { timeoutMs: 20_000, signal });
		const d = JSON.parse(stdout) as Record<string, unknown>;
		return {
			name: String(d.name ?? name),
			id: String(d.id ?? ""),
			placement,
			state: String(d.state ?? "unknown"),
			region: String(d.region ?? ""),
			cpu: String(d.cpu ?? ""),
			memory: String(d.memory ?? ""),
			profile: String(d.credential_profile ?? d.profile ?? ""),
		};
	} catch {
		// Fallback to `cw ls --output json` if `cw info --output json` is unavailable on an older CLI.
		const all = await cwList(config, placement, signal);
		const match = all.find((e) => e.name === name || e.id === name);
		if (!match) throw new Error(`Codewire ${placement} environment "${name}" was not found.`);
		return {
			name: match.name,
			id: match.id,
			placement: match.placement,
			state: match.state,
			region: match.region,
			cpu: "",
			memory: "",
			profile: "",
		};
	}
}

export async function cwCreate(config: AccountConfig, input: CwCreateInput, signal?: AbortSignal): Promise<CwInfo> {
	const args = ["create", placementFlag(input.placement), "--no-file", "--name", input.name, "--yes"];
	if (input.placement === "local") args.push("--path-mode", "empty");
	if (input.preset?.trim()) args.push("--preset", input.preset.trim());
	if (input.placement === "cloud" && (input.region?.trim() || config.defaultRegion.trim())) {
		args.push("--region", (input.region?.trim() || config.defaultRegion.trim()));
	}
	const cpu = input.cpu?.trim() || config.defaultCpu.trim();
	if (cpu) args.push("--cpu", cpu);
	const memory = input.memory?.trim() || config.defaultMemory.trim();
	if (memory) args.push("--memory", memory);
	const disk = input.disk?.trim() || config.defaultDisk.trim();
	if (disk) args.push("--disk", disk);
	if (input.noProfile) {
		args.push("--no-profile");
	} else {
		const profile = input.profile?.trim() || config.defaultProfile.trim();
		if (profile) args.push("--profile", profile);
	}
	if (input.placement === "cloud" && input.isolation) {
		args.push("--isolation", input.isolation);
	}
	if (input.placement === "cloud") {
		const idle = input.idleSuspend?.trim() || config.defaultIdleSuspend.trim();
		if (idle && idle !== "off") args.push("--idle-suspend", idle);
	}
	if (input.snapshot?.trim()) args.push("--snapshot", input.snapshot.trim());
	if (input.repo?.trim()) args.push(input.repo.trim());

	await runCw(config, args, { timeoutMs: 180_000, signal });
	return cwInfo(config, input.placement, input.name, signal);
}

export async function cwLifecycle(
	config: AccountConfig,
	placement: Placement,
	name: string,
	action: "start" | "stop" | "suspend" | "resume" | "hibernate",
	signal?: AbortSignal,
): Promise<CwInfo> {
	await runCw(config, [action, placementFlag(placement), name], { timeoutMs: 120_000, signal });
	return cwInfo(config, placement, name, signal);
}

export async function cwSnapshot(
	config: AccountConfig,
	placement: Placement,
	name: string,
	snapshotName?: string,
	signal?: AbortSignal,
): Promise<{ name: string; envName: string }> {
	const snap = snapshotName?.trim() || `${name}-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}`;
	await runCw(config, ["snapshot", "create", placementFlag(placement), name, "--name", snap], {
		timeoutMs: 180_000,
		signal,
	});
	return { name: snap, envName: name };
}

export async function cwFork(
	config: AccountConfig,
	placement: Placement,
	sourceName: string,
	newName: string,
	signal?: AbortSignal,
): Promise<CwInfo> {
	await runCw(config, ["fork", placementFlag(placement), sourceName, "--name", newName], {
		timeoutMs: 180_000,
		signal,
	});
	return cwInfo(config, placement, newName, signal);
}

export async function cwListPorts(
	config: AccountConfig,
	placement: Placement,
	name: string,
	signal?: AbortSignal,
): Promise<CwPortMapping[]> {
	const { stdout } = await runCw(config, ["ports", placementFlag(placement), name, "--output", "json"], {
		timeoutMs: 20_000,
		signal,
	});
	let parsed: unknown;
	try {
		parsed = JSON.parse(stdout || "[]");
	} catch {
		return [];
	}
	const list = Array.isArray(parsed)
		? parsed
		: typeof parsed === "object" && parsed !== null && Array.isArray((parsed as { ports?: unknown[] }).ports)
			? (parsed as { ports: unknown[] }).ports
			: [];
	return list
		.map((raw) => {
			const item = raw as Record<string, unknown>;
			const port = Number(item.port ?? item.guest_port ?? 0);
			const accessRaw = String(item.access ?? "creator");
			const access: PreviewAccess =
				accessRaw === "public" || accessRaw === "org_members" ? accessRaw : "creator";
			const url =
				String(item.url ?? item.preview_url ?? "") ||
				(placement === "local" && port > 0 ? `http://127.0.0.1:${Number(item.host_port ?? port)}` : "");
			return {
				port,
				label: String(item.label ?? `port-${port}`),
				access,
				url,
			};
		})
		.filter((m) => m.port > 0);
}

export async function cwPublishPort(
	config: AccountConfig,
	placement: Placement,
	name: string,
	port: number,
	options: { label?: string; access?: PreviewAccess } = {},
	signal?: AbortSignal,
): Promise<CwPortMapping> {
	const args = ["ports", placementFlag(placement), name, "--publish", String(port)];
	const label = options.label?.trim() || `port-${port}`;
	const access = options.access ?? config.defaultPreviewAccess;
	if (placement === "cloud") {
		args.push("--label", label, "--access", access);
	}
	const { stdout } = await runCw(config, args, { timeoutMs: 30_000, signal });
	const urlMatch = stdout.match(/https?:\/\/\S+/);
	const ports = await cwListPorts(config, placement, name, signal).catch(() => []);
	const found = ports.find((p) => p.port === port);
	if (found) return found;
	return {
		port,
		label,
		access,
		url: urlMatch ? urlMatch[0] : placement === "local" ? `http://127.0.0.1:${port}` : "",
	};
}

export async function cwUnpublishPort(
	config: AccountConfig,
	placement: Placement,
	name: string,
	port: number,
	signal?: AbortSignal,
): Promise<void> {
	await runCw(config, ["ports", placementFlag(placement), name, "--unpublish", String(port)], {
		timeoutMs: 30_000,
		signal,
	});
}

export async function prepareSshFiles(
	config: AccountConfig,
	placement: Placement,
	envName: string,
	signal?: AbortSignal,
): Promise<{ host: string; user: string; configFile: string; knownHostsFile: string; hostKeyAlias: string }> {
	const alias = placement === "local" ? `cw-local-${envName}` : `cw-cloud-${envName}`;
	const bin = cwBin(config);
	const serverPart = config.server.trim() ? ` --server ${config.server.trim()}` : "";
	const dir = join(tmpdir(), "pi-roam-codewire-ssh");
	await mkdir(dir, { recursive: true, mode: 0o700 });

	const safeName = alias.replace(/[^a-zA-Z0-9._-]/g, "_");
	const configFile = join(dir, `${safeName}.ssh_config`);
	const knownHostsFile = join(dir, `${safeName}.known_hosts`);

	// Fetch the verified host key directly from Codewire so OpenSSH checks strict host keys without TOFU.
	const { stdout: knownHostsOut } = await runCw(config, [placementFlag(placement), "ssh", "known-hosts", alias], {
		timeoutMs: 20_000,
		signal,
	});
	const hostLines = knownHostsOut
		.split("\n")
		.map((l) => l.trim())
		.filter((l) => l.length > 0 && !l.startsWith("#"))
		.map((l) => (l.startsWith(alias) ? l : `${alias} ${l}`))
		.join("\n");
	await writeFile(knownHostsFile, `${hostLines}\n`, { mode: 0o600 });
	await chmod(knownHostsFile, 0o600);

	const sshConfig = [
		`Host ${alias}`,
		`    ProxyCommand "${bin}"${serverPart} ${placementFlag(placement)} shell --stdio %n`,
		`    User codewire`,
		`    ServerAliveInterval 15`,
		`    ServerAliveCountMax 4`,
		"",
	].join("\n");
	await writeFile(configFile, sshConfig, { mode: 0o600 });
	await chmod(configFile, 0o600);

	return {
		host: alias,
		user: "codewire",
		configFile,
		knownHostsFile,
		hostKeyAlias: alias,
	};
}
