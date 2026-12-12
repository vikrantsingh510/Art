'use client';

import { useState } from 'react';
import { Field } from '@/components/ui';
import {
  emptyGuidedLookStep,
  parseGuidedLookConfig,
  serializeGuidedLookConfig,
} from '@/lib/guided-look';

function editorStepsFromArtwork(artwork) {
  const parsed = parseGuidedLookConfig(artwork?.guidedLook);
  return parsed.steps.map((step) => ({
    id: step.id,
    title: step.title,
    description: step.description,
    narration: step.narration || '',
    published: step.published === true,
    x: Number(step.region.x.toFixed(3)),
    y: Number(step.region.y.toFixed(3)),
    width: Number(step.region.width.toFixed(3)),
    height: Number(step.region.height.toFixed(3)),
  }));
}

export function guidedLookPayloadFromEditor(steps) {
  if (!Array.isArray(steps) || steps.length === 0) {
    return null;
  }
  return serializeGuidedLookConfig({
    steps: steps.map((step, index) => ({
      id: step.id,
      sortOrder: index,
      title: step.title,
      description: step.description,
      narration: step.narration,
      published: step.published === true,
      region: {
        x: Number(step.x),
        y: Number(step.y),
        width: Number(step.width),
        height: Number(step.height),
      },
    })),
  });
}

export function GuidedLookEditor({ artwork, onChange }) {
  const [steps, setSteps] = useState(() => editorStepsFromArtwork(artwork));

  function emit(nextSteps) {
    onChange?.(guidedLookPayloadFromEditor(nextSteps));
  }

  function updateStep(index, patch) {
    const next = steps.map((step, i) => (i === index ? { ...step, ...patch } : step));
    setSteps(next);
    emit(next);
  }

  function addStep() {
    const next = [...steps, {
      ...emptyGuidedLookStep(steps.length),
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    }];
    setSteps(next);
    emit(next);
  }

  function removeStep(index) {
    const next = steps.filter((_, i) => i !== index).map((step, i) => ({
      ...step,
      id: step.id || `stop-${i + 1}`,
    }));
    setSteps(next);
    emit(next);
  }

  function moveStep(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= steps.length) {
      return;
    }
    const next = steps.slice();
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setSteps(next);
    emit(next);
  }

  return (
    <section className="space-y-5">
      <h2 className="font-display text-2xl">Guided look</h2>
      <p className="text-sm text-patina">
        Optional artwork-specific stops. Public visitors only see published stops. Leave empty if this work has no recorded tour — the storefront will not invent details.
        Crop coordinates are fractions of the catalogue image (0–1).
      </p>
      {steps.map((step, index) => (
        <div key={`${step.id}-${index}`} className="space-y-3 rounded border border-fillet p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="label-sm text-patina">Stop {index + 1} · {step.id}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => moveStep(index, -1)} disabled={index === 0}>
                Move up
              </button>
              <button type="button" className="btn-secondary" onClick={() => moveStep(index, 1)} disabled={index === steps.length - 1}>
                Move down
              </button>
              <button type="button" className="btn-secondary" onClick={() => removeStep(index)}>
                Remove
              </button>
            </div>
          </div>
          <Field label="Stable id">
            <input
              className="field-input"
              value={step.id}
              onChange={(event) => updateStep(index, { id: event.target.value })}
            />
          </Field>
          <Field label="Title">
            <input
              className="field-input"
              value={step.title}
              onChange={(event) => updateStep(index, { title: event.target.value })}
            />
          </Field>
          <Field label="Explanation">
            <textarea
              className="field-input"
              rows={3}
              value={step.description}
              onChange={(event) => updateStep(index, { description: event.target.value })}
            />
          </Field>
          <Field label="Narration (optional)">
            <textarea
              className="field-input"
              rows={2}
              value={step.narration}
              onChange={(event) => updateStep(index, { narration: event.target.value })}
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
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 accent-charcoal"
              checked={step.published === true}
              onChange={(event) => updateStep(index, { published: event.target.checked })}
            />
            Published
          </label>
        </div>
      ))}
      <button type="button" className="btn-secondary" onClick={addStep}>
        Add a stop
      </button>
    </section>
  );
}
