import { DirectionProvider } from "@base-ui/react/direction-provider";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { Suspense } from "react";
import { I18n } from "../core/i18n/I18n";
import type { Refusal } from "../core/learn/isolate";
import { findLanguage } from "../core/i18n/languages";
import { useLanguage } from "../core/i18n/language";
import { SystemProvider } from "../core/kinds/SystemProvider";
import { Live } from "../core/units/Live";
import { Console } from "./Console";
import { LearnRefused } from "./LearnRefused";
import { StartError } from "./StartError";

export function App({ queryClient, refusal }: { queryClient: QueryClient; refusal: Refusal | null }) {
  const lang = useLanguage();
  return (
    <QueryClientProvider client={queryClient}>
      <I18n code={lang}>
        <StartError>
          {refusal ? (
            <LearnRefused why={refusal} />
          ) : (
            <Suspense>
              <DirectionProvider direction={findLanguage(lang).dir}>
                <SystemProvider>
                  <Live>
                    <Console />
                  </Live>
                </SystemProvider>
              </DirectionProvider>
            </Suspense>
          )}
        </StartError>
      </I18n>
    </QueryClientProvider>
  );
}
