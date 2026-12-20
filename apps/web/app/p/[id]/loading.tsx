const LINE_WIDTHS = [72, 48, 60, 35, 80, 52, 66, 41, 58, 74, 30, 62, 45, 70, 38, 55, 64, 49, 76, 33];

export default function PasteLoading() {
  return (
    <main className="app-wrap paste" aria-busy="true" aria-label="Loading this log">
      <div className="paste-skeleton paste-skeleton--title" />
      <div className="paste-skeleton paste-skeleton--meta" />
      <div className="sb-log paste-skeleton__log">
        {LINE_WIDTHS.map((width, i) => <div className="paste-skeleton" key={i} style={{ width: `${width}%` }} />)}
      </div>
    </main>
  );
}
