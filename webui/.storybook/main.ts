import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.stories.tsx"],
  viteFinal: (config) => ({ ...config, define: { ...config.define, __TEST_LANGUAGES__: "true" } }),
  core: { disableTelemetry: true },
};
export default config;
