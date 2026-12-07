import type { Preview } from "@storybook/react-vite";
import "../../css/app.css";
import "../../assets/one-psim/bridge.css";

const preview: Preview = {
  globalTypes: {
    theme: { toolbar: { title: "Тема", items: ["dark", "light"] } },
  },
  initialGlobals: { theme: "dark" },
  decorators: [
    (Story, { globals }) => {
      document.documentElement.dataset["theme"] = globals["theme"] === "light" ? "light" : "dark";
      return <Story />;
    },
  ],
};
export default preview;
