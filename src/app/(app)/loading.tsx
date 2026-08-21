export default function AppLoading() {
  return (
    <div className="page-stack" aria-busy="true" aria-label="Carregando dados">
      <div className="skeleton skeleton-header" />
      <div className="skeleton-grid"><div className="skeleton skeleton-card large" /><div className="skeleton skeleton-card" /></div>
      <span className="sr-only">Carregando seu espaço de estudos…</span>
    </div>
  );
}
