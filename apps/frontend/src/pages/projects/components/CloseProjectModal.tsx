import React from 'react';
import { useModalA11y } from '../../../hooks/useModalA11y';

interface CloseProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  projectName: string;
  isLoading?: boolean;
  serverError?: string | null;
}

export const CloseProjectModal: React.FC<CloseProjectModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  projectName,
  isLoading = false,
  serverError,
}) => {
  const { dialogRef, onOverlayClick } = useModalA11y<HTMLDivElement>(isOpen, onClose, !isLoading);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onOverlayClick}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-project-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className="modal-header">
          <h2 className="modal-title" id="close-project-title">Close Project</h2>
        </div>
        <div className="modal-body">
          <p>Are you sure you want to close the project "{projectName}"?</p>
          <p className="text-warning text-sm mb-md">
            Closing removes access for every user. The project stays on your list as Closed.
          </p>
          {serverError && (
            <div className="modal-error" role="alert">
              {serverError}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button onClick={onClose} disabled={isLoading} className="btn btn-secondary" autoFocus>
            Cancel
          </button>
          <button onClick={onConfirm} disabled={isLoading} className="btn btn-destructive">
            {isLoading ? 'Closing...' : 'Close Project'}
          </button>
        </div>
      </div>
    </div>
  );
};
