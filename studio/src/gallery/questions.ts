export interface GalleryQuestion {
  id: string;
  question: string;
  learn: string;
  goldenSql: string;
}

export const GALLERY_QUESTIONS: GalleryQuestion[] = [
  {
    id: 'trending-top10-past-month',
    question: 'Which repos trended most in the past month on 2025-05-01?',
    learn: 'The trimmed trending leaderboard: top 10 for language All, joined to repos for names.',
    goldenSql: `SELECT r.repo_name, t.stars, t.forks, t.pull_requests, t.total_score
FROM trending_repos t
JOIN repos r ON r.repo_id = t.repo_id
WHERE t.language = 'All' AND t.period = 'past_month' AND CAST(t.dt AS DATE) = DATE '2025-05-01'
  AND COALESCE(r.is_deleted, false) = false
ORDER BY t.total_score DESC
LIMIT 10`,
  },
  {
    id: 'monthly-stars-collection-repo',
    question: 'Show monthly star growth for the most-starred collection repo.',
    learn: 'repo_monthly_summary covers collection repos only, and its month column needs CAST(month AS DATE).',
    goldenSql: `SELECT CAST(m.month AS DATE) AS month, m.stars, r.repo_name
FROM repo_monthly_summary m
JOIN repos r ON r.repo_id = m.repo_id
WHERE m.repo_id = (
  SELECT repo_id FROM collection_items
  WHERE deleted_at IS NULL AND repo_id IS NOT NULL
  ORDER BY stars_total DESC NULLS LAST
  LIMIT 1
)
ORDER BY CAST(m.month AS DATE)
LIMIT 500`,
  },
  {
    id: 'events-by-month-2025',
    question: 'How many GitHub events were added each month in 2025?',
    learn: 'events_total is a minutely estimate; post-2025-05-24 values are lower bounds, not exact counts.',
    goldenSql: `SELECT CAST(DATE_TRUNC('month', record_time) AS DATE) AS month,
       SUM(events_increment) AS events_added,
       MAX(events_total) AS events_total
FROM events_total
WHERE record_time >= TIMESTAMP '2025-01-01' AND record_time < TIMESTAMP '2026-01-01'
GROUP BY 1
ORDER BY 1
LIMIT 12`,
  },
  {
    id: 'collections-most-items',
    question: 'Which collections contain the most repos?',
    learn: 'Joining collections to collection_items, respecting deleted_at IS NULL on both sides.',
    goldenSql: `SELECT c.name, COUNT(ci.id) AS item_count
FROM collections c
JOIN collection_items ci ON ci.collection_id = c.id
WHERE c.deleted_at IS NULL AND ci.deleted_at IS NULL
GROUP BY c.name
ORDER BY item_count DESC
LIMIT 10`,
  },
  {
    id: 'repos-by-stars',
    question: 'Which repos have the most stars?',
    learn: 'Leaderboards filter deleted repos out; the seed only covers the collection/trending universe.',
    goldenSql: `SELECT repo_name, owner_login, primary_language, stars, forks
FROM repos
WHERE COALESCE(is_deleted, false) = false
ORDER BY stars DESC
LIMIT 10`,
  },
  {
    id: 'language-share-repos',
    question: 'How are repos in the seed split by primary language?',
    learn: 'Grouping the repos dimension by primary_language (empty means unknown upstream).',
    goldenSql: `SELECT COALESCE(NULLIF(primary_language, ''), 'Unknown') AS language, COUNT(*) AS repo_count
FROM repos
WHERE COALESCE(is_deleted, false) = false
GROUP BY 1
ORDER BY repo_count DESC
LIMIT 20`,
  },
  {
    id: 'trending-rust-past-week',
    question: 'Show the Rust trending repos for past_week in early 2025.',
    learn: 'Per-language trending is trimmed to the top 5 on Mondays (past_week) — the cutoff is disclosed on the answer.',
    goldenSql: `SELECT CAST(t.dt AS DATE) AS dt, r.repo_name, t.stars, t.pull_requests, t.total_score
FROM trending_repos t
JOIN repos r ON r.repo_id = t.repo_id
WHERE t.language = 'Rust' AND t.period = 'past_week'
  AND CAST(t.dt AS DATE) >= DATE '2025-01-01' AND CAST(t.dt AS DATE) < DATE '2025-06-01'
  AND COALESCE(r.is_deleted, false) = false
ORDER BY t.dt DESC, t.total_score DESC
LIMIT 25`,
  },
  {
    id: 'repos-created-per-year',
    question: 'How many seed repos were created each year?',
    learn: 'created_at coverage is imperfect upstream (many NULLs), so this counts only repos with a timestamp.',
    goldenSql: `SELECT CAST(EXTRACT(YEAR FROM created_at) AS INTEGER) AS year, COUNT(*) AS repos_created
FROM repos
WHERE created_at IS NOT NULL AND COALESCE(is_deleted, false) = false
GROUP BY 1
ORDER BY 1
LIMIT 100`,
  },
  {
    id: 'top-collection-visits',
    question: 'Which collection had the most visits last month?',
    learn: 'past_month_visits is a stale snapshot metric on the collections table, not live traffic.',
    goldenSql: `SELECT name, past_month_visits, public
FROM collections
WHERE deleted_at IS NULL
ORDER BY past_month_visits DESC NULLS LAST
LIMIT 10`,
  },
  {
    id: 'forks-vs-stars',
    question: 'How do forks compare to stars across the top repos?',
    learn: 'A scatter of forks against stars — watch for the long tail of very popular repos.',
    goldenSql: `SELECT stars, forks, repo_name
FROM repos
WHERE COALESCE(is_deleted, false) = false AND stars > 0
ORDER BY stars DESC
LIMIT 500`,
  },
];

export function findGalleryQuestion(question: string): GalleryQuestion | undefined {
  const norm = question.trim().toLowerCase();
  return GALLERY_QUESTIONS.find((g) => g.question.trim().toLowerCase() === norm);
}
