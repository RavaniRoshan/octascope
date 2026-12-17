import { useEffect, useState } from 'react';
import { githubUrl, studioUrl } from '../../lib/links';

const links = [
  { label: 'Product', href: '#product' },
  { label: 'Examples', href: '#examples' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Data', href: '#data' },
  { label: 'Docs', href: `${githubUrl}#readme` },
];

function Mark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="14" cy="14" r="9" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <path d="M20.5 20.5 28 28" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M9.5 16.5 13 12.5l3 2.5 4-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Navigation() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="navigation">
      <div className="nav-inner">
        <a className="brand" href="#top" aria-label="octascope home">
          <Mark />
          <span>octascope</span>
        </a>
        <nav className={`nav-links${open ? ' nav-open' : ''}`} aria-label="Main navigation">
          {links.map((link) => (
            <a key={link.label} href={link.href} onClick={() => setOpen(false)}>{link.label}</a>
          ))}
          <a className="btn btn-primary nav-cta" href={studioUrl}>Open studio <span aria-hidden="true">↗</span></a>
        </nav>
        <button
          className="nav-toggle"
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span /><span /><span />
        </button>
      </div>
    </header>
  );
}
