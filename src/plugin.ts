// Declares the plugin's namespace (`codewire.environments`) in a leaf module to avoid circular imports.

import { plugin } from "@earendil-works/pi-roam/v1";

export const codewirePlugin = plugin("codewire.environments");
