/** Lightweight model selection type — kept for the background multi-model send logic. */
export interface SelectedModel {
  name: string;
  provider: string;
  modelName: string;
  modelConfigurationId: number | null;
  displayName: string;
}

export const MAX_MODELS = 5;
