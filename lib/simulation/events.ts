export type SimLevel = "stage" | "info" | "calc" | "result" | "warn";
export type SimStage = "setup" | "classical" | "choose" | "exponentiate" | "measure" | "qft" | "sample" | "fractions" | "factors" | "done";

export interface SimEvent {
  /** Milliseconds since the run started, from performance.now(). */
  t: number;
  level: SimLevel;
  text: string;
  stage?: SimStage;
}

export type SimEmit = (level: SimLevel, text: string, stage?: SimStage) => void;
