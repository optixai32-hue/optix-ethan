/**
 * Kilo Gateway model catalog — the models exposed by the Kilo AI
 * OpenAI-compatible HTTP gateway (https://api.kilo.ai/api/gateway).
 *
 * This is an added provider (not part of upstream backend/onyx/llm/
 * constants.py WELL_KNOWN_PROVIDER_NAMES): the gateway speaks the OpenAI
 * chat-completions wire format, so it is served by llm/providers/kilo.ts
 * (a thin subclass of OpenaiCompatProvider) and seeded into llm_provider /
 * model_configuration at boot by llm/setup.ts ensureKiloProvider().
 *
 * The first entry is the explicitly requested default model (Kilo gateway
 * free tier) and is used as the provider's default_model_name everywhere
 * (DB seed, factory listing, recommended-models surface).
 */

export const KILO_PROVIDER_ID = "kilo";

export interface KiloModel {
  name: string;
  displayName: string;
  supportsImageInput?: boolean;
  supportsReasoning?: boolean;
}

export const KILO_MODELS: readonly KiloModel[] = [
  // Single model — the NVIDIA Nemotron 3.5 Super VL 120B inference endpoint.
  {
    name: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    displayName: "Nelth-3.5-Thinking",
    supportsImageInput: true,
    supportsReasoning: true,
  },
];

/** Default Kilo model — the first catalog entry (single source of truth). */
export const KILO_DEFAULT_MODEL_NAME: string = KILO_MODELS[0].name;
