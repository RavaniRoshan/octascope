import { useState } from 'react';
import { buildShareHash } from '../lib/share';

interface Props {
  question: string;
  sql?: string;
  onCopySql?: () => void;
}

export default function ShareBar({ question, sql, onCopySql }: Props) {
  const [copied, setCopied] = useState<'link' | 'sql' | null>(null);

  const copyText = async (text: string, which: 'link' | 'sql') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(which);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const shareUrl = () => {
    const hash = buildShareHash({ q: question, sql });
    return `${window.location.href.split('#')[0]}${hash}`;
  };

  return (
    <div className="sharebar">
      <button type="button" className="btn btn-secondary btn-small" onClick={() => void copyText(shareUrl(), 'link')} disabled={!question}>
        {copied === 'link' ? 'Link copied' : 'Copy share link'}
      </button>
      {sql && onCopySql ? (
        <button type="button" className="btn btn-secondary btn-small" onClick={onCopySql}>
          {copied === 'sql' ? 'Copied' : 'Copy SQL'}
        </button>
      ) : null}
      <span className="hint">Share links carry the question and SQL only — never results or keys.</span>
    </div>
  );
}
