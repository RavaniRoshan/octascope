import { studioUrl } from '../../lib/links';

function Icon({ kind }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (kind === 'trend') return <svg viewBox="0 0 24 24" {...common}><path d="M3 18 9 12l4 3 8-9" /><path d="M16 6h5v5" /></svg>;
  if (kind === 'growth') return <svg viewBox="0 0 24 24" {...common}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>;
  if (kind === 'collections') return <svg viewBox="0 0 24 24" {...common}><rect x="3" y="4" width="7" height="7" rx="1.5" /><rect x="14" y="4" width="7" height="7" rx="1.5" /><rect x="3" y="15" width="7" height="5" rx="1.5" /><rect x="14" y="15" width="7" height="5" rx="1.5" /></svg>;
  if (kind === 'events') return <svg viewBox="0 0 24 24" {...common}><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /><circle cx="12" cy="12" r="3.5" /></svg>;
  if (kind === 'repo') return <svg viewBox="0 0 24 24" {...common}><path d="M5 3h11l3 3v15H5z" /><path d="M16 3v4h4M8 11h8M8 15h8M8 19h5" /></svg>;
  return <svg viewBox="0 0 24 24" {...common}><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M15 3v6h6a9 9 0 0 0-6-6z" /></svg>;
}

const cases = [
  { kind: 'trend', tag: 'Rankings', title: 'Find what is trending', body: 'Top repos by day, language, and time window — from the OSSInsight trending leaderboard.', example: 'Which repos trended most in the past month on 2025-05-01?' },
  { kind: 'growth', tag: 'Growth', title: 'Compare star trajectories', body: 'Monthly stars and pull requests for the collection repos tracked by the dataset.', example: 'Show monthly star growth for the most-starred collection repo.' },
  { kind: 'collections', tag: 'Ecosystems', title: 'Explore curated collections', body: '102 collections from MCP clients to time-series databases, with their member repos.', example: 'Which collections contain the most repos?' },
  { kind: 'events', tag: 'Activity', title: 'Measure event volume', body: 'Track the cumulative GitHub event counter and monthly additions with honest caveat labels.', example: 'How many GitHub events were added each month in 2025?' },
  { kind: 'repo', tag: 'Metadata', title: 'Inspect repo metadata', body: 'Stars, forks, languages, licenses and archive status for the seed universe of repos.', example: 'Which repos have the most stars?' },
  { kind: 'language', tag: 'Languages', title: 'Understand language mix', body: 'See how the trending and collection universes split across primary languages.', example: 'How are repos in the seed split by primary language?' },
];

export default function UseCases() {
  return (
    <section className="use-cases section" id="product" aria-labelledby="use-cases-title">
      <div className="section-head">
        <span className="eyebrow">WHAT YOU CAN ASK</span>
        <h2 id="use-cases-title">Questions the dataset can actually answer</h2>
        <p>Each card runs a verified SQL query against the bundled seed. Click one to see it work — no API key needed.</p>
      </div>
      <div className="case-grid">
        {cases.map((item) => (
          <article className="case-card" key={item.title}>
            <span className="case-icon"><Icon kind={item.kind} /></span>
            <span className="case-tag">{item.tag}</span>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
            <a href={`${studioUrl}#/q/${encodeURIComponent(item.example)}`}>Try this question <span aria-hidden="true">→</span></a>
          </article>
        ))}
      </div>
    </section>
  );
}
