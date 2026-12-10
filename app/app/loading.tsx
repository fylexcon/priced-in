export default function LoadingDashboard() {
  return (
    <main className="main dashboard" id="main" aria-busy="true">
      <h1>Listing events</h1>
      <p role="status">Loading listing events…</p>
      <div className="loading-table" aria-hidden="true" />
    </main>
  );
}
