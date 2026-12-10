'use client';

import { useState } from 'react';
import { Field } from '@/components/ui';
import { buildGuidedLookSteps, serializeGuidedLookConfig } from '@/lib/guided-look';

export function guidedLookPayloadFromEditor(enabled, steps) {
  if (!enabled) {
    return null;
  }
  return serializeGuidedLookConfig({
    enabled: true,
    steps: steps.map((step) => ({
      id: step.id,
      title: step.title,
      description: step.description,
      region: {
        x: Number(step.x),
        y: Number(step.y),
        width: Number(step.width),
        height: Number(step.height),
      },
    })),
  });
}

function stepsFromArtwork(artwork) {
  return buildGuidedLookSteps(artwork).map((step) => ({
    id: step.id,
    title: step.title,
    description: step.description,
    x: Number(step.region.x.toFixed(3)),
    y: Number(step.region.y.toFixed(3)),
    width: Number(step.region.width.toFixed(3)),
    height: Number(step.region.height.toFixed(3)),
  }));
}

export function GuidedLookEditor({ artwork, onChange }) {
  const [enabled, setEnabled] = useState(() => Boolean(artwork?.guidedLook?.steps?.length));
  const [steps, setSteps] = useState(() => stepsFromArtwork(artwork));

  function emit(nextEnabled, nextSteps) {
    onChange?.(guidedLookPayloadFromEditor(nextEnabled, nextSteps));
  }

  function updateStep(index, patch) {
    const next = steps.map((step, i) => (i === index ? { ...step, ...patch } : step));
    setSteps(next);
    emit(enabled, next);
  }

  function toggle(nextEnabled) {
    setEnabled(nextEnabled);
    emit(nextEnabled, steps);
  }

  return (
    <section className="space-y-5">
      <h2 className="font-display text-2xl">Guided look</h2>
      <p className="text-sm text-patina">
        Optional. Leave off to use fallback copy and default crop regions. Coordinates are fractions of the image (0–1). Publishing does not require this section.
      </p>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="h-3.5 w-3.5 accent-charcoal"
          checked={enabled}
          onChange={(event) => toggle(event.target.checked)}
        />
        Save custom Guided Look steps for this work
      </label>
      {enabled ? steps.map((step, index) => (
        <div key={step.id} className="space-y-3 rounded border border-fillet p-4">
          <p className="label-sm text-patina">Step {index + 1} · {step.id}</p>
          <Field label="Title">
            <input
              className="field-input"
              value={step.title}
              onChange={(event) => updateStep(index, { title: event.target.value })}
            />
          </Field>
          <Field label="Description">
            <textarea
              className="field-input"
              rows={3}
              value={step.description}
              onChange={(event) => updateStep(index, { description: event.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {['x', 'y', 'width', 'height'].map((key) => (
              <Field key={key} label={key}>
                <input
                  className="field-input"
                  type="number"
                  min="0"
                  max="1"
                  step="0.01"
                  value={step[key]}
                  onChange={(event) => updateStep(index, { [key]: event.target.value })}
                />
              </Field>
            ))}
          </div>
        </div>
      )) : null}
    </section>
  );
}
