import { studioUrl } from '../../lib/links';

export default function CallToAction() {
  return (
    <section className="cta section" aria-labelledby="cta-title">
      <div className="cta-panel">
        <div className="cta-orbit" aria-hidden="true">
          <span className="orbit-ring ring-one" />
          <span className="orbit-ring ring-two" />
          <span className="orbit-core">?</span>
          <span className="orbit-node node-one" />
          <span className="orbit-node node-two" />
          <span className="orbit-node node-three" />
        </div>
        <div className="cta-copy">
          <span className="eyebrow">NO SIGNUP. NO SERVER. NO WAITING.</span>
          <h2 id="cta-title">Ready to ask GitHub something?</h2>
          <p>Open the studio and run a gallery question straight away. Add a model key only when you want to ask something new.</p>
          <div className="cta-actions">
            <a className="btn btn-light" href={studioUrl}>Open the studio <span aria-hidden="true">↗</span></a>
            <a className="btn btn-ghost" href="#examples">Browse the examples</a>
          </div>
        </div>
      </div>
    </section>
  );
}
