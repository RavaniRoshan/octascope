import React from 'react';

/** The complete announcement is one link, including its arrow affordance. */
export default function App() {
  return (
    <aside className="announcement" aria-label="Benchmark report announcement">
      <div className="announcement-content">
        <a className="announcement-link" href="https://www.fullcast.com/ebooks/2026-benchmarks-report-the-state-of-gtm-in-2026/" target="_blank" rel="noopener noreferrer">
          <span className="announcement-text">🎉 The 2026 Benchmarks Report is Finally Here!&nbsp;🎉</span>
          <span className="announcement-arrow" aria-hidden="true">
            <svg viewBox="0 0 16 11"><path d="M.4 6.2h6.4v4.4l8.8-5.1L6.8.4v4.4H.4z" /></svg>
          </span>
        </a>
      </div>
    </aside>
  );
}
