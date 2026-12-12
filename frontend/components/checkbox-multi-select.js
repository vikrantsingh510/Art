export function CheckboxMultiSelect({
  name,
  label,
  hint,
  options = [],
  defaultValue = [],
  emptyLabel = 'No options available.',
}) {
  const selected = new Set((Array.isArray(defaultValue) ? defaultValue : []).map(String));

  return (
    <fieldset className="admin-chip-select space-y-2">
      <legend className="label-sm text-patina">{label}</legend>
      {hint ? <p className="text-xs text-patina">{hint}</p> : null}
      {options.length === 0 ? (
        <p className="text-sm text-patina">{emptyLabel}</p>
      ) : (
        <div className="admin-chip-select-list">
          {options.map((option) => (
            <label key={option.id} className="admin-chip">
              <input
                type="checkbox"
                name={name}
                value={option.id}
                defaultChecked={selected.has(String(option.id))}
              />
              <span>{option.name}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
