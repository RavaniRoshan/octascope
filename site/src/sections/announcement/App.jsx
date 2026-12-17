export default function Announcement() {
  return (
    <div className="announcement">
      <span className="announcement-dot" aria-hidden="true" />
      <span>
        The OSSInsight GitHub dataset is open. <strong>octascope</strong> makes it queryable in your browser.
      </span>
      <a href="#data">Read the dataset contract <span aria-hidden="true">→</span></a>
    </div>
  );
}
