import { dataUrl, githubUrl, studioUrl } from '../../lib/links';

const columns = [
  { title: 'Product', links: [['Studio', studioUrl], ['Examples', '#examples'], ['How it works', '#how-it-works']] },
  { title: 'Data', links: [['Dataset contract', `${githubUrl}/blob/main/docs/dataset.md`], ['Caveats', `${githubUrl}/blob/main/docs/caveats.md`], ['Hugging Face', dataUrl]] },
  { title: 'Project', links: [['Repository', githubUrl], ['Eval report', `${githubUrl}/blob/main/docs/eval-report.md`], ['Build plan', `${githubUrl}/blob/main/plan.md`]] },
];

export default function Footer() {
  return (
    <footer className="footer" aria-label="Footer">
      <div className="footer-main">
        <div className="footer-brand">
          <span className="footer-mark" aria-hidden="true">◉</span>
          <strong>octascope</strong>
          <p>Ask GitHub anything. Run the SQL in your browser.</p>
        </div>
        {columns.map((column) => (
          <nav className="footer-column" key={column.title} aria-label={column.title}>
            <h3>{column.title}</h3>
            {column.links.map(([label, href]) => (
              <a key={label} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer' : undefined}>{label}</a>
            ))}
          </nav>
        ))}
      </div>
      <div className="footer-bottom">
        <span>Data: OSSInsight (PingCAP), ODC-BY 1.0. Not affiliated with OSSInsight, PingCAP, or GitHub.</span>
        <span>© {new Date().getFullYear()} octascope · MIT code</span>
      </div>
    </footer>
  );
}
