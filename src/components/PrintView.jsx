import { toPlainText } from '../engine/exporters.js';

export default function PrintView({ sections, content }) {
  const plainText = toPlainText({ sections, content });
  const blocks = plainText ? plainText.split(/\n\n(?=BRIEF|DELIVERABLES CHECKLIST|QUESTIONS FOR THE CLIENT|ORIGINAL REQUEST)/) : [];

  return (
    <div className="print-view" aria-hidden="true">
      <h1 className="print-title">BriefReady Export</h1>
      {blocks.map((block, index) => {
        const newlineIndex = block.indexOf('\n');
        const heading = newlineIndex === -1 ? block : block.slice(0, newlineIndex);
        const body = newlineIndex === -1 ? '' : block.slice(newlineIndex + 1);
        return (
          <section key={`${heading}-${index}`} className="print-section">
            <h2 className="print-heading">{heading}</h2>
            <pre className="print-body">{body}</pre>
          </section>
        );
      })}
    </div>
  );
}
