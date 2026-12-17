import { GALLERY_QUESTIONS, type GalleryQuestion } from '../gallery/questions';

interface Props {
  onPick: (q: GalleryQuestion) => void;
}

export default function Gallery({ onPick }: Props) {
  return (
    <section id="gallery" className="gallery" aria-label="Gallery questions">
      <h2>Gallery</h2>
      <p className="section-sub">
        Ten curated questions with bundled SQL. They run locally through DuckDB — no API key needed.
      </p>
      <div className="gallery-grid">
        {GALLERY_QUESTIONS.map((q) => (
          <button key={q.id} type="button" className="gallery-card" onClick={() => onPick(q)}>
            <span className="gallery-question">{q.question}</span>
            <span className="gallery-learn">{q.learn}</span>
            <span className="gallery-run">Run locally →</span>
          </button>
        ))}
      </div>
    </section>
  );
}
