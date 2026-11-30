import { createContext } from "react";
export const FaqContext = createContext<{
  generationId: string;
  ask: (question: string) => Promise<boolean>;
  busy: boolean;
  collecting: boolean;
  exclusiveOptions: string[];
}>({
  generationId: "",
  ask: async () => false,
  busy: false,
  collecting: false,
  exclusiveOptions: [],
});
