export default function ReferenceDate({ value, onChange }) {
  return (
    <div className="reference-date-field">
      <label htmlFor="reference-date-input" className="reference-date-label">
        Request received on
      </label>
      <input
        id="reference-date-input"
        type="date"
        className="reference-date-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
