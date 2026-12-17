const steps = [
  { n: '01', title: 'Ask', body: 'Type a question in plain English, or start from a gallery example that needs no key.' },
  { n: '02', title: 'Draft SQL', body: 'The model receives a compact schema, data caveats, and few-shot examples — not the raw 300 GB dataset.' },
  { n: '03', title: 'Validate & run', body: 'A read-only guard rejects unsafe statements. DuckDB-WASM executes the query in a browser worker.' },
  { n: '04', title: 'Explain', body: 'You get editable SQL, a chart, a table, a short narrative, and badges for every caveat that applies.' },
];

const tiles = [
  ['DuckDB-WASM', 'Seven curated views over pinned OSSInsight Parquet, loaded once into your browser.'],
  ['Read-only guard', 'A single SELECT or WITH only. No DDL, DML, file readers, or remote URLs.'],
  ['Two repair attempts', 'Execution errors go back to the model with the exact message. No silent failures.'],
  ['Caveat badges', 'Known defects and trimming rules stay visible next to the answer they affect.'],
  ['BYOK or Ollama', 'Use OpenAI-compatible providers, Anthropic, or a local Ollama endpoint. Keys stay in your browser.'],
  ['Static hosting', 'No server, no account, no database, no telemetry. Just files on GitHub Pages.'],
];

export default function Architecture() {
  return (
    <section className="architecture section" id="how-it-works" aria-labelledby="architecture-title">
      <div className="architecture-panel">
        <div className="section-head section-head-light">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2 id="architecture-title">Your question stays local. So does the answer.</h2>
          <p>The model writes SQL. Your browser decides whether to run it.</p>
        </div>
        <ol className="flow">
          {steps.map((step) => (
            <li key={step.n}>
              <span className="flow-n">{step.n}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
      <div className="tile-grid">
        {tiles.map(([title, body]) => (
          <article className="feature-tile" key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
