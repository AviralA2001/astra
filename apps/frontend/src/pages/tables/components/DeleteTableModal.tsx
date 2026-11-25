import React from 'react';
import { useModalA11y } from '../../../hooks/useModalA11y';

interface DeleteTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  tableName: string;
  isLoading?: boolean;
  serverError?: string | null;
}

export const DeleteTableModal: React.FC<DeleteTableModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  tableName,
  isLoading = false,
  serverError,
}) => {
  const handleConfirm = () => {
    onConfirm();
  };

  const { dialogRef, onOverlayClick } = useModalA11y<HTMLDivElement>(isOpen, onClose, !isLoading);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onOverlayClick}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-table-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className="modal-header">
          <h2 className="modal-title" id="delete-table-title">Delete Table</h2>
        </div>
        <div className="modal-body">
          <p>Are you sure you want to delete the table "{tableName}"?</p>
          <p className="text-warning text-sm mb-md">This action cannot be undone.</p>
          {serverError && (
            <div className="modal-error" role="alert">
              {serverError}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={isLoading}
            className="btn btn-destructive"
          >
            {isLoading ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};