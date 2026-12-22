# Changelog

## [0.1.1] - 2026-12-22

- Remove `package.json` from the release branch so `pi-roam plugin install https://github.com/codewiresh/pi-roam-codewire` installs directly from Git without running `npm install` (required while `@earendil-works/pi-roam` is not yet on the public npm registry).

## [0.1.0] - 2026-12-22

- Initial release of the Codewire plugin for Pi Roam (`codewire.environments`).
- Support for both Codewire Cloud Sandboxes and Local Codewire VMs as Pi Roam machines (`pi.environments.machine`).
- Zero-config SSH transport via `cw shell --stdio` and `cw ssh known-hosts` (no manual SSH key generation or rotation).
- Live app previews (`CodewirePreview`) and Pi Roam Port Forwards (`ForwardCarriers`) backed by `cw ports`.
- Agent tools to create, attach, start, stop, suspend, resume, snapshot, and fork Codewire environments and open live previews beside the chat.
