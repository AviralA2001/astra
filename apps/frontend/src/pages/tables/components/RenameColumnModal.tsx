import React, { useState, useEffect } from 'react';
import { useModalA11y } from '../../../hooks/useModalA11y';

interface RenameColumnModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (newName: string) => void;
  currentName: string;
  isLoading?: boolean;
  serverError?: string | null;
}

export const RenameColumnModal: React.FC<RenameColumnModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  currentName,
  isLoading = false,
  serverError,
}) => {
  const [newName, setNewName] = useState(currentName);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNewName(currentName);
      setError('');
    }
  }, [isOpen, currentName]);

  const handleConfirm = () => {
    if (!newName.trim()) {
      setError('Column name cannot be empty');
      return;
    }
    onConfirm(newName);
    setError('');
  };

  const handleClose = () => {
    setNewName(currentName);
    setError('');
    onClose();
  };

  const { dialogRef, onOverlayClick } = useModalA11y<HTMLDivElement>(isOpen, handleClose, !isLoading);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onOverlayClick}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-column-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className="modal-header">
          <h2 className="modal-title" id="rename-column-title">Rename Column</h2>
        </div>
        <div className="modal-body">
          <div className="input-group">
            <label htmlFor="column-name" className="input-label">Column Name</label>
            <input
              id="column-name"
              type="text"
              className="input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={isLoading}
              autoFocus
            />
          </div>
          {(error || serverError) && <div className="modal-error" role="alert">{error || serverError}</div>}
        </div>
        <div className="modal-footer">
          <button
            onClick={handleClose}
            disabled={isLoading}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={isLoading || !newName.trim()}
            className="btn btn-primary"
          >
            {isLoading ? 'Renaming...' : 'Rename'}
          </button>
        </div>
      </div>
    </div>
  );
};