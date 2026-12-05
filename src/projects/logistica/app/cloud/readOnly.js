// Só ver (nuvem sem login de editor): a mudança não passa. next pode ser valor ou função (setState).
export const guardedUpdate = (readOnly, prev, next) => (readOnly ? prev : typeof next === "function" ? next(prev) : next);
