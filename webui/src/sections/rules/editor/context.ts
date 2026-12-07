import type { RuleContent } from "../../../core/api/gen/contract.schemas";
import type { RuleWords } from "../words";

export interface StepContext {
  /** Всё правило: от его событий зависит, что предложить шагу */
  content: RuleContent;
  words: RuleWords;
  /** Само правило: себя оно не запускает */
  selfId: string | null;
}
