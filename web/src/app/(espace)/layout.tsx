import type { ReactNode as NoeudReact } from "react";

import { CoquilleApplication } from "@/composants/coquille-application";

export default function DispositionEspace({
  children: enfants,
}: {
  children: NoeudReact;
}) {
  return <CoquilleApplication enfants={enfants} />;
}
