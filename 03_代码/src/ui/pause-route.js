function pauseRoute(page, state, dialog, key, repeat) {
  if (repeat) return "";
  if (dialog) return key === "Escape" ? "resume" : "";
  if (key !== "Escape" && key !== "Pause") return "";
  if (state === "MENU" && (page === "team" || page === "review")) return page;
  if (["OPENING", "INTRO", "REVEAL", "DROP", "SETTLE"].includes(state)) return "quiz";
  return "";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { pauseRoute };
}
