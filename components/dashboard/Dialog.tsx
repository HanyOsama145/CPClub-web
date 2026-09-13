import React from 'react';

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info' | 'confirm';
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
}

const Dialog: React.FC<DialogProps> = ({ 
  isOpen, 
  onClose, 
  title, 
  message, 
  type = 'info', 
  onConfirm, 
  confirmText = 'OK', 
  cancelText = 'Cancel', 
  showCancel = false 
}) => {
  if (!isOpen) return null;

  const getIconAndColor = () => {
    switch (type) {
      case 'success':
        return {
          icon: '✓',
          bgColor: 'bg-success/15',
          iconColor: 'text-success',
          accentColor: 'border-success/30',
          btnColor: 'bg-success hover:bg-success/90'
        };
      case 'error':
        return {
          icon: '✕',
          bgColor: 'bg-error/15',
          iconColor: 'text-error',
          accentColor: 'border-error/30',
          btnColor: 'bg-error hover:bg-error/90'
        };
      case 'warning':
        return {
          icon: '!',
          bgColor: 'bg-warning/15',
          iconColor: 'text-warning',
          accentColor: 'border-warning/30',
          btnColor: 'bg-warning hover:bg-warning/90'
        };
      case 'confirm':
        return {
          icon: '?',
          bgColor: 'bg-primary/15',
          iconColor: 'text-primary',
          accentColor: 'border-primary/30',
          btnColor: 'bg-primary hover:bg-primary/90'
        };
      default:
        return {
          icon: 'i',
          bgColor: 'bg-primary/15',
          iconColor: 'text-primary',
          accentColor: 'border-primary/30',
          btnColor: 'bg-primary hover:bg-primary/90'
        };
    }
  };

  const { icon, bgColor, iconColor, accentColor, btnColor } = getIconAndColor();

  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm modal-backdrop-enter" onClick={onClose}>
      <div className="bg-white border border-onyx/10 rounded-2xl shadow-2xl shadow-black/20 max-w-md w-full modal-enter overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={`flex items-center gap-4 p-6 border-b ${accentColor}`}>
          <div className={`${bgColor} ${iconColor} w-11 h-11 rounded-xl flex items-center justify-center text-xl font-bold flex-shrink-0`}>
            {icon}
          </div>
          <h2 className="text-lg font-heading font-semibold text-onyx">{title}</h2>
        </div>

        {/* Content */}
        <div className="p-6">
          <p className="text-onyx/60 whitespace-pre-line leading-relaxed">{message}</p>
        </div>

        {/* Actions */}
        <div className="flex gap-3 p-6 pt-0">
          {showCancel && (
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-onyx/60 bg-onyx/[0.04] border border-onyx/15 rounded-xl hover:bg-onyx/[0.08] hover:text-onyx transition-all duration-200 font-medium text-sm"
            >
              {cancelText}
            </button>
          )}
          <button
            onClick={handleConfirm}
            className={`flex-1 px-4 py-2.5 text-white rounded-xl font-medium transition-all duration-200 text-sm btn-glow ${btnColor}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dialog;
