// The app's own rule and labels for llama.cpp (GGUF) models, from src/utils/ramEstimation.ts and
// src/components/browse/ModelCard.tsx on the main branch of github.com/tng4480/huggingbox:
// estimate = file size x 1.2; under 60% of RAM fits, under 90% may be tight, above that is too large.
// File sizes are approximate 4-bit (Q4_K_M) downloads, in GB.
export const MODELS = [
  { name: 'Llama 3.2 3B', file: 2.0 },
  { name: 'Qwen2.5 7B', file: 4.7 },
  { name: 'Qwen2.5 14B', file: 9.0 },
  { name: 'Mistral Small 24B', file: 14.3 },
  { name: 'Qwen2.5 32B', file: 19.9 },
].map((m) => ({ ...m, need: Math.round(m.file * 12) / 10 }));
export const PER_STICK = 8;
export function fit(need, ram) { if (!need || !ram) return 'unknown'; const r = need / ram; return r < .6 ? 'fits' : r < .9 ? 'tight' : 'large'; }
export const LABEL = { fits: 'Fits RAM', tight: 'May be tight', large: 'Too large', unknown: 'RAM unknown' };
