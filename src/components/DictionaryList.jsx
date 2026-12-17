import { useState } from 'react';
import { triggerButtonRipple } from '../hooks/ripple.js';

export default function DictionaryList({
  items,
  listKey,
  emptyText,
  onEdit,
  onDelete,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  if (!items || items.length === 0) {
    return <p className="empty-state-message">{emptyText}</p>;
  }

  function startEdit(item) {
    setEditingId(item.id);
    setDraft(item.term);
    setError('');
  }

  function submitEdit(id) {
    const res = onEdit(listKey, id, draft);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setEditingId(null);
    setError('');
  }

  return (
    <ul className="dict-list">
      {items.map((item) => (
        <li key={item.id} className="dict-item-row">
          {editingId === item.id ? (
            <div className="dict-edit-inline">
              <label htmlFor={`dict-edit-${item.id}`} className="visually-hidden">
                Edit term
              </label>
              <input
                id={`dict-edit-${item.id}`}
                type="text"
                className="text-input-field"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    submitEdit(item.id);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    setEditingId(null);
                    setError('');
                  }
                }}
                maxLength={65}
                autoFocus
              />
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => submitEdit(item.id)}
              >
                Save
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => {
                  setEditingId(null);
                  setError('');
                }}
              >
                Cancel
              </button>
              {error && (
                <p className="error-message" role="alert">
                  {error}
                </p>
              )}
            </div>
          ) : (
            <>
              <span className="dict-term-text">{item.term}</span>
              <div className="button-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-small fx-ripple"
                  onClick={() => startEdit(item)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small fx-ripple"
                  onClick={(e) => {
                    triggerButtonRipple(e);
                    onDelete(listKey, item.id);
                  }}
                >
                  Delete
                </button>
              </div>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
