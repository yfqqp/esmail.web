import type { ReactElement } from "react";
import type { AiProviderStatus } from "./provider-registry.mjs";
import type { AiControlSnapshot } from "./control-center-model";
export function AiControlCenter(props: {
  locale: "ar" | "en" | "ru";
  providers: AiProviderStatus[];
  routing: AiControlSnapshot["routing"];
}): ReactElement;
