# Codewire

Give your Pi Roam agent isolated **Codewire Cloud Sandboxes** and **Local Codewire VMs** with credential-proxy security, instant suspend/resume, snapshots, live forks, and interactive app previews right beside your chat.

## Features

- **Cloud Sandboxes + Local VMs:** Run Pi Roam coding tools, Files, Terminals, and stdio MCP servers inside Codewire Cloud Sandboxes (`--cloud`) or Local VMs (`--local`).
- **Zero-config SSH transport:** Connects `pi-env` over `cw shell --stdio` with strict host-key verification via `cw ssh known-hosts` — no manual SSH key generation or rotation.
- **Credential-proxy security:** Attach a Codewire credential profile (`--profile`) so API keys and tokens stay in Codewire's proxy and never enter the VM.
- **Auto-wake & lifecycle controls:** Automatically wakes suspended or stopped environments on connect; start, stop, suspend, resume, snapshot, and live-fork directly from Pi Roam or via agent tools.
- **Live Previews & Port Forwards:** Integrates with Pi Roam's Port Forwards (`cw ports --publish`) and adds a live **Codewire Preview** pane (`https://*.cwpreview.sh` on cloud, `http://127.0.0.1:<port>` on local) beside your conversation.

## Prerequisites

- [Pi Roam](https://pi.dev) `1.10.0` or newer
- [Codewire CLI (`cw`)](https://codewire.sh) installed on the machine running Pi Roam (`cw login` for Cloud Sandboxes, `cw setup` for Local VMs)

## Install

In Pi Roam, open **Settings → Plugins → Add plugin** and paste:

```text
https://github.com/codewiresh/pi-roam-codewire
```

Or install from the command line:

```sh
pi-roam plugin install https://github.com/codewiresh/pi-roam-codewire
```

Zero runtime npm dependencies — installs directly from Git.

## Setup

1. Open **Global → Codewire** and click **Check connection** to verify `cw` and discover your Cloud and Local environments.
2. Optionally configure global defaults (placement, region, CPU/memory, credential profile, idle-suspend duration, and default preview access).
3. In workspace settings, choose **New here → Machines → Codewire Environment** to create a new sandbox or attach an existing one, then select it as your session's machine.

## Live Previews

Start your web server inside the Codewire environment (binding to `0.0.0.0`) and ask Pi:

> Start the dev server on port 3000 and open a live Codewire preview beside this chat.

Or open **Add a view (+) → New… → Codewire Preview**, enter the port, and click **Make**.

## Agent Tools

When an agent has Editor access in a workspace, it can manage environments and previews directly:

- `codewire__environments__environment__create` — create a new Cloud Sandbox or Local VM
- `codewire__environments__environment__attach` — attach an existing Codewire environment
- `codewire__environments__environment__start` / `stop` / `suspend` / `resume`
- `codewire__environments__environment__snapshot` — take a disk snapshot
- `codewire__environments__environment__fork` — live-fork a running or suspended Cloud Sandbox
- `codewire__environments__preview__open` — publish a port and open a live preview beside the chat

## License

MIT
