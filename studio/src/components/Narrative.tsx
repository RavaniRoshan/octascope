interface Props {
  text?: string;
}

export default function Narrative({ text }: Props) {
  if (!text) return null;
  return (
    <section className="narrative" aria-label="Summary">
      <h3>Summary</h3>
      <p>{text}</p>
    </section>
  );
}
