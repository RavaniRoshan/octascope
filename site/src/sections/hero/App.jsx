import { studioUrl } from '../../lib/links';

const examples = [
  'Which repos trended most in the past month?',
  'Show monthly star growth for collection repos.',
  'How many GitHub events were added in 2025?',
  'Which collections contain the most repos?',
  'What is the language mix of trending repos?',
];

const bars = [38, 52, 44, 68, 58, 82, 74, 96];

export default function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero-inner">
        <div className="hero-copy">
          <span className="eyebrow">LOCAL-FIRST GITHUB ANALYTICS</span>
          <h1 id="hero-title">Ask GitHub anything.<br /><em>Get SQL you can read.</em></h1>
          <p className="hero-lead">
            octascope turns plain-English questions into DuckDB SQL and runs them in your browser over
            OSSInsight’s released GitHub dataset. No backend, no tracking, no black box.
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="#examples">Try an example <span aria-hidden="true">→</span></a>
            <a className="btn btn-secondary" href={studioUrl}>Open the studio</a>
          </div>
          <ul className="hero-facts">
            <li>Runs in your browser</li>
            <li>Bring your own model key</li>
            <li>Works without a key</li>
          </ul>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="visual-panel">
            <div className="visual-head">
              <span className="window-dots"><i /><i /><i /></span>
              <span>studio · query.sql</span>
            </div>
            <pre className="visual-code"><code>{`SELECT r.repo_name, t.stars, t.total_score
FROM trending_repos t
JOIN repos r USING (repo_id)
WHERE t.language = 'All'
  AND t.period = 'past_month'
ORDER BY t.total_score DESC
LIMIT 10;`}</code></pre>
            <div className="visual-chart">
              {bars.map((height, index) => (
                <span key={index} style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="visual-foot">
              <span className="pill pill-good">✓ 9 rows</span>
              <span className="pill">68 ms in DuckDB-WASM</span>
            </div>
          </div>
          <div className="float-chip float-chip-a">12.2B events indexed</div>
          <div className="float-chip float-chip-b">179k monthly rows</div>
          <div className="float-chip float-chip-c">0 servers</div>
        </div>
      </div>

      <div className="question-marquee" aria-label="Example questions">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <div className="marquee-group" key={copy} aria-hidden={copy === 1}>
              {examples.map((example) => (
                <span key={example}>{example}<i>✦</i></span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
