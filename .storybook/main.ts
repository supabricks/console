import type { StorybookConfig } from "@storybook/react-vite";

// The component catalogue: every component of the new console with its
// variants and states. Stories sit beside the components as *.stories.tsx.
const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.stories.tsx"],
  // Nothing about this repository leaves the machine.
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
};

export default config;
