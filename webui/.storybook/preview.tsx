import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Preview } from "@storybook/react-vite";
import { I18n } from "../src/core/i18n/I18n";
import "../../css/app.css";
import "../../assets/one-psim/bridge.css";
import "../src/rtl.css";

const queryClient = new QueryClient();
const preview: Preview = {
  globalTypes: {
    theme: { toolbar: { title: "Тема", items: ["dark", "light"] } },
    lang: { toolbar: { title: "Язык", items: ["ru", "en", "ar-XB"] } },
  },
  initialGlobals: { theme: "dark", lang: "ru" },
  decorators: [
    (Story, { globals }) => {
      document.documentElement.dataset["theme"] = globals["theme"] === "light" ? "light" : "dark";
      return (
        <QueryClientProvider client={queryClient}>
          <I18n code={String(globals["lang"])}>
            <Story />
          </I18n>
        </QueryClientProvider>
      );
    },
  ],
};
export default preview;
