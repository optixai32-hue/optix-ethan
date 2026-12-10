"use client";

/**
 * assistant-ui style model selector — single-line trigger + popover content.
 * Matches the `elements/model-selector` product API.
 */
import React, { useState } from "react";
import { Popover, SelectButton } from "@opal/components";
import { cn } from "@opal/utils";

export interface ModelOption {
  id: string;
  name: string;
  /** Reasoning-effort selection is intentionally omitted for Nelth-3.5-Thinking. */
  efforts?: boolean;
}

export interface ModelSelectorRootProps {
  models: ModelOption[];
  value: string;
  onValueChange: (value: string) => void;
  effort?: string;
  onEffortChange?: (effort: string) => void;
  children: React.ReactNode;
}

interface ModelSelectorContextValue {
  models: ModelOption[];
  value: string;
  onValueChange: (value: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const ModelSelectorContext = React.createContext<ModelSelectorContextValue | null>(null);

export function ModelSelectorRoot({
  models,
  value,
  onValueChange,
  children,
}: ModelSelectorRootProps) {
  const [open, setOpen] = useState(false);
  return (
    <ModelSelectorContext.Provider value={{ models, value, onValueChange, open, setOpen }}>
      <Popover open={open} onOpenChange={setOpen}>
        {children}
      </Popover>
    </ModelSelectorContext.Provider>
  );
}

function useModelSelector(): ModelSelectorContextValue {
  const ctx = React.useContext(ModelSelectorContext);
  if (!ctx) throw new Error("ModelSelector components must be inside ModelSelectorRoot");
  return ctx;
}

export function ModelSelectorTrigger() {
  const { models, value, open, setOpen } = useModelSelector();
  const selected = models.find((m) => m.id === value) ?? models[0];
  return (
    <Popover.Trigger asChild>
      <div data-testid="model-selector-trigger" onClick={() => setOpen(!open)}>
        <SelectButton chevron icon={undefined}>
          {selected?.name ?? "Model"}
        </SelectButton>
      </div>
    </Popover.Trigger>
  );
}

export function ModelSelectorContent() {
  const { models, value, onValueChange, setOpen } = useModelSelector();
  return (
    <Popover.Content side="top" align="start" width={60}>
      <div className="flex flex-col gap-1 p-1" data-testid="model-selector-content">
        {models.map((model) => (
          <SelectButton
            key={model.id}
            state={model.id === value ? "selected" : "empty"}
            icon={undefined}
            onClick={() => {
              onValueChange(model.id);
              setOpen(false);
            }}
          >
            {model.name}
          </SelectButton>
        ))}
      </div>
    </Popover.Content>
  );
}
