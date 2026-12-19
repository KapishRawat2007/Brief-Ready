export default function ExportPreview({ text }) {
  return (
    <div className="export-preview-box fx-scrollbars" tabIndex={0} aria-label="Export preview">
      <pre className="export-preview-text">{text}</pre>
    </div>
  );
}
