import { useEffect, useRef, useState } from 'react';
import { triggerButtonRipple } from '../hooks/ripple.js';
import EmptyState from './EmptyState.jsx';
import { CrossIcon } from './icons.jsx';

export default function DictionaryList({
  items,
  listKey,
  emptyText,
  busy = false,
  onEdit,
  onDelete,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [leavingId, setLeavingId] = useState(null);
  const leaveTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    };
  }, []);

  if (!items || items.length === 0) {
    return <EmptyState message={emptyText} />;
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
        <li key={item.id} className={`dict-item-row list-row-enter ${leavingId === item.id ? 'list-row-leaving' : ''}`}>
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
                disabled={busy || leavingId === item.id}
                onClick={() => submitEdit(item.id)}
              >
                Save
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                disabled={leavingId === item.id}
                onClick={() => {
                  setEditingId(null);
                  setError('');
                }}
              >
                Cancel
              </button>
              {error && (
                <p className="error-message" role="alert">
                  <CrossIcon size={15} className="notice-inline-icon" />
                  <span>{error}</span>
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
                  disabled={busy || leavingId === item.id}
                  onClick={() => startEdit(item)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small fx-ripple"
                  disabled={busy || leavingId === item.id}
                  onClick={(e) => {
                    if (leavingId === item.id) return;
                    triggerButtonRipple(e);
                    const reduced =
                      typeof window !== 'undefined' &&
                      window.matchMedia &&
                      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    if (reduced) {
                      onDelete(listKey, item.id);
                      return;
                    }
                    setLeavingId(item.id);
                    leaveTimerRef.current = setTimeout(() => {
                      setLeavingId(null);
                      onDelete(listKey, item.id);
                    }, 160);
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
