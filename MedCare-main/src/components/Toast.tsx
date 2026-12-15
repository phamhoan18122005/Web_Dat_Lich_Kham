import React from 'react';
import { useClinic } from '../context/ClinicContext';

/** Hien thi cac thong bao ngan trong ung dung. */
export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useClinic();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const iconName =
          toast.tone === 'error'
            ? 'error'
            : toast.tone === 'info'
              ? 'info'
              : 'check_circle';
        const iconColor =
          toast.tone === 'error'
            ? 'text-error-container'
            : toast.tone === 'info'
              ? 'text-primary-fixed'
              : 'text-primary-fixed';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto bg-inverse-surface text-inverse-on-surface px-4 py-3 rounded-xl shadow-xl flex items-center justify-between gap-3 border border-white/10"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={`material-symbols-outlined text-[22px] shrink-0 ${iconColor}`}>
                {iconName}
              </span>
              <span className="font-body-md text-body-md font-medium leading-snug">
                {toast.message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-inverse-on-surface/70 hover:text-inverse-on-surface shrink-0"
              aria-label="Đóng thông báo"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        );
      })}
    </div>
  );
};
