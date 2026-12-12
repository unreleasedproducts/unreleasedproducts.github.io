// One fixed colour per model, shared by every page. Colour follows the model,
// never its rank, so a model keeps its colour when tables are re-sorted.
// Slots 1–7 of a validated categorical palette, in the paper's model order.
// These are the palette's dark-surface steps, checked against the site's navy
// panels (#111a2e): every adjacent pair stays apart under colour-blind vision,
// and every colour clears 3:1 contrast.
export const modelOrder = [
  "GPT-6.1 Terra",
  "Claude Haiku 5.5",
  "Gemini 3.8 Flash",
  "DeepSeek V4.1 Flash",
  "GLM 5.3 Flash",
  "MiMo V2.6 Flash",
  "MiniMax M3.1 Flash",
];
const palette = [
  "#338ced", // blue
  "#e76624", // orange
  "#00a888", // aqua
  "#d28e05", // yellow
  "#e24d8b", // magenta
  "#0aac23", // green
  "#9887ef", // violet
];
const ids = {
  "openai/gpt-6.1-terra": "GPT-6.1 Terra",
  "anthropic/claude-haiku-5.5": "Claude Haiku 5.5",
  "google/gemini-3.8-flash": "Gemini 3.8 Flash",
  deepseek: "DeepSeek V4.1 Flash",
  glm: "GLM 5.3 Flash",
  mimo: "MiMo V2.6 Flash",
  minimax: "MiniMax M3.1 Flash",
};

/** Colour for a model, given its display name or its raw model id. */
export function modelColor(model) {
  const index = modelOrder.indexOf(ids[model] || model);
  return index === -1 ? "#8a94ad" : palette[index];
}

export const evilSides = new Set(["mafia", "evil"]);
/** "good" or "evil" for a role or a faction name, for colour and badges. */
export function sideOf(roleOrFaction) {
  return ["mafia", "evil", "Assassin", "Minion", "Morgana", "Mordred", "Oberon"].includes(roleOrFaction)
    ? "evil"
    : "good";
}
