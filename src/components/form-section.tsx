/** A titled group of related form controls (fieldset + legend). */
export function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-4 text-sm font-medium">{title}</legend>
      {children}
    </fieldset>
  );
}
