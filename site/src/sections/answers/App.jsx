import { Autoplay, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/pagination';
import { studioUrl } from '../../lib/links';

const answers = [
  {
    question: 'Which repos trended most in the past month on 2025-05-01?',
    sql: "SELECT r.repo_name, t.stars, t.total_score FROM trending_repos t JOIN repos r USING (repo_id) WHERE t.language = 'All' AND t.period = 'past_month' ORDER BY t.total_score DESC LIMIT 10",
    result: '9 named repos · top score 141,726.66',
    note: 'Trimmed leaderboard: top 10 per snapshot. total_score is a ranking composite.',
  },
  {
    question: 'How many GitHub events were added each month in 2025?',
    sql: "SELECT DATE_TRUNC('month', record_time) AS month, SUM(events_increment) AS added FROM events_total WHERE record_time >= TIMESTAMP '2025-01-01' GROUP BY 1 ORDER BY 1",
    result: '12 monthly buckets from the 1.26M-row event counter',
    note: 'Estimates; post-2025-05-24 values are lower bounds.',
  },
  {
    question: 'Which collections contain the most repos?',
    sql: 'SELECT c.name, COUNT(ci.id) AS items FROM collections c JOIN collection_items ci ON ci.collection_id = c.id WHERE c.deleted_at IS NULL AND ci.deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 10',
    result: 'MCP Clients leads with 299 items',
    note: 'Soft-deleted rows are excluded; visits are a stale snapshot metric.',
  },
  {
    question: 'Which non-deleted repos have the most stars?',
    sql: 'SELECT repo_name, primary_language, stars FROM repos WHERE COALESCE(is_deleted, false) = false ORDER BY stars DESC LIMIT 10',
    result: 'Top 10 from the 4,102-repo dimension',
    note: 'About 24% of upstream rows were never refreshed; zero can mean unknown.',
  },
];

export default function Answers() {
  return (
    <section className="answers section" id="examples" aria-labelledby="answers-title">
      <div className="section-head">
        <span className="eyebrow">REAL QUERIES, REAL CAVEATS</span>
        <h2 id="answers-title">See an answer before you ask your own</h2>
        <p>These examples come from the same golden-SQL set used to test the agent.</p>
      </div>
      <Swiper
        modules={[Autoplay, Pagination]}
        spaceBetween={20}
        slidesPerView={1}
        loop
        autoplay={{ delay: 8500, disableOnInteraction: false }}
        pagination={{ clickable: true }}
        breakpoints={{ 768: { slidesPerView: 2 }, 1180: { slidesPerView: 3 } }}
        className="answers-swiper"
      >
        {answers.map((item) => (
          <SwiperSlide key={item.question}>
            <article className="answer-card">
              <div className="answer-top">
                <span className="answer-dot" />
                <span>Example answer</span>
              </div>
              <h3>{item.question}</h3>
              <pre><code>{item.sql}</code></pre>
              <div className="answer-result"><strong>Result</strong> {item.result}</div>
              <p className="answer-note">{item.note}</p>
            </article>
          </SwiperSlide>
        ))}
      </Swiper>
      <div className="answers-foot">
        <a className="btn btn-primary" href={studioUrl}>Ask your own question <span aria-hidden="true">→</span></a>
      </div>
    </section>
  );
}
