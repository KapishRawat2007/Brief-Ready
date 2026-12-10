import CopyButton from './CopyButton.jsx';

export default function EditableSection({
  id,
  title,
  value,
  onChange,
  copyLabel = 'Copy',
  rows = 8,
}) {
  return (
    <section className="editable-section" aria-labelledby={`${id}-heading`}>
      <div className="editable-header">
        <h3 id={`${id}-heading`}>{title}</h3>
        <CopyButton text={value} label={copyLabel} />
      </div>
      <label htmlFor={id} className="visually-hidden">
        {title}
      </label>
      <textarea
        id={id}
        className="editable-textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
      />
    </section>
  );
}
