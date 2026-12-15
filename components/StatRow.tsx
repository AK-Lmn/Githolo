type StatRowProps = {
  label: string;
  value: number | string;
};

export function StatRow({ label, value }: StatRowProps) {
  const text =
    typeof value === "number" ? value.toLocaleString("en-US") : value;

  // dt comes first in the DOM; flex-col-reverse shows the value on top.
  return (
    <div className="flex flex-col-reverse px-4 py-3">
      <dt className="text-small text-muted-foreground">{label}</dt>
      <dd className="font-mono text-stat font-medium">{text}</dd>
    </div>
  );
}
