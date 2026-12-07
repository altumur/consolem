import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { Suspense } from "react";
import { I18n } from "../core/i18n/I18n";
import { SystemProvider } from "../core/kinds/SystemProvider";
import { Live } from "../core/units/Live";
import { Console } from "./Console";
import { StartError } from "./StartError";

export function App({ queryClient, lang }: { queryClient: QueryClient; lang: string | null }) {
  return (
    <QueryClientProvider client={queryClient}>
      <I18n code={lang}>
        <StartError>
          <Suspense>
            <SystemProvider>
              <Live>
                <Console />
              </Live>
            </SystemProvider>
          </Suspense>
        </StartError>
      </I18n>
    </QueryClientProvider>
  );
}
