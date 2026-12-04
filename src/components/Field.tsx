export function Field({ name, label, error, type = 'text', hint, ...rest }: { name: string; label: string; error?: string; type?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className="field-label">{label}</label>
      <input id={`f-${name}`} name={name} type={type} className="field" aria-invalid={!!error} aria-describedby={error ? `e-${name}` : hint ? `h-${name}` : undefined} {...rest} />
      {hint && !error && <p id={`h-${name}`} className="mt-1.5 text-[13px] text-navy/55">{hint}</p>}
      {error && <p id={`e-${name}`} className="field-error">{error}</p>}
    </div>
  );
}
