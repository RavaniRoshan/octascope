import { useEffect, useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import { dataUrl, githubUrl } from '../../lib/links';

const resources = [
  { tag: 'Reference', title: 'Dataset contract', body: 'Pinned revisions, exact schemas, row counts and what is deliberately excluded.', href: `${githubUrl}/blob/main/docs/dataset.md` },
  { tag: 'Read first', title: 'Data caveats', body: 'Broken columns, lower-bound event counts, trimmed leaderboards and stale snapshots.', href: `${githubUrl}/blob/main/docs/caveats.md` },
  { tag: 'Measured', title: 'Eval report', body: '40 golden SQL questions, 55 unit tests, browser smoke checks and honest gaps.', href: `${githubUrl}/blob/main/docs/eval-report.md` },
  { tag: 'Source', title: 'Hugging Face data', body: 'The four OSSInsight datasets released under ODC-BY 1.0 by PingCAP.', href: dataUrl },
];

export default function Resources() {
  const [visible, setVisible] = useState(false);
  const host = useRef(null);

  useEffect(() => {
    const node = host.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="resources section" id="data" ref={host} aria-labelledby="resources-title">
      <div className={`resources-head reveal${visible ? ' is-visible' : ''}`}>
        <div>
          <span className="eyebrow">KNOW THE DATA</span>
          <h2 id="resources-title">Honest docs, not marketing gloss</h2>
        </div>
        <div className="carousel-controls">
          <button type="button" className="carousel-prev" aria-label="Previous resource">←</button>
          <button type="button" className="carousel-next" aria-label="Next resource">→</button>
        </div>
      </div>
      <Swiper
        slidesPerView={1}
        spaceBetween={18}
        loop
        grabCursor
        navigation={{ prevEl: '.carousel-prev', nextEl: '.carousel-next' }}
        breakpoints={{ 700: { slidesPerView: 2 }, 1100: { slidesPerView: 3 } }}
        className={`resources-swiper reveal${visible ? ' is-visible' : ''}`}
      >
        {resources.map((item) => (
          <SwiperSlide key={item.title}>
            <a className="resource-card" href={item.href} target="_blank" rel="noreferrer">
              <span className="resource-tag">{item.tag}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <span className="resource-arrow" aria-hidden="true">↗</span>
            </a>
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}
