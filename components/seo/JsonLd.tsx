/**
 * Renders schema.org structured data. A plain <script> (not next/script):
 * it's data, not code. "<" is escaped so content can't close the tag early.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  // Several items share one object: some browser extensions fail on a bare list.
  const document = Array.isArray(data)
    ? { "@context": "https://schema.org", "@graph": data.map(({ "@context": _, ...item }) => item) }
    : data;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(document).replace(/</g, "\\u003c") }}
    />
  );
}
