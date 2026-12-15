import React, { useMemo, useState } from 'react';
import { useClinic } from '../context/ClinicContext';
import { formatDateVN, isSlotAvailableForBooking } from '../services/scheduleRules';
import { Appointment } from '../types/clinic';

interface RescheduleModalProps {
  appointment: Appointment | null;
  onClose: () => void;
}

/** Hop thoai chon lich moi de gui yeu cau doi lich. */
export const RescheduleModal: React.FC<RescheduleModalProps> = ({
  appointment,
  onClose,
}) => {
  const { slots, doctors, rescheduleAppointment, showToast } = useClinic();
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [error, setError] = useState<string>('');

  const availableSlots = useMemo(() => {
    if (!appointment) return [];
    return slots
      .filter(
        (s) =>
          s.doctorId === appointment.doctorId &&
          (s.id === appointment.slotId || isSlotAvailableForBooking(s))
      )
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  }, [appointment, slots]);

  if (!appointment) return null;
  const doctor = doctors.find((d) => d.id === appointment.doctorId);

  const handleConfirm = async () => {
    if (!selectedSlotId) {
      setError('Vui lòng chọn một khung giờ mới khả dụng.');
      return;
    }
    const res = await rescheduleAppointment(appointment.id, selectedSlotId);
    if (!res.ok) {
      setError(res.error || 'Không thể đổi lịch.');
      showToast(res.error || 'Không thể đổi lịch.', 'error');
      return;
    }
    setSelectedSlotId('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md">
      <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-lg p-space-lg flex flex-col gap-space-md">
        <div className="flex items-start justify-between gap-space-md">
          <div>
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-primary font-semibold">
              Đổi khung giờ khám
            </span>
            <h3 className="font-headline-sm text-headline-sm text-on-surface mt-space-xs font-bold">
              Mã lịch hẹn: {appointment.code}
            </h3>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {doctor?.fullName || 'Bác sĩ phụ trách'} • Ngày {formatDateVN(appointment.date)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-space-xs rounded-lg text-on-surface-variant hover:bg-surface-container-low"
            aria-label="Đóng"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="bg-surface-container-low text-on-surface-variant rounded-lg p-space-sm flex items-start gap-space-sm font-body-sm text-body-sm">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
            swap_horiz
          </span>
          <span>
            Mã lịch hẹn <strong>{appointment.code}</strong> sẽ được giữ nguyên không thay đổi
            sau khi cập nhật khung giờ mới.
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between mb-space-sm">
            <p className="font-label-lg text-label-lg text-on-surface font-semibold">
              Khung giờ còn chỗ trống:
            </p>
            <span className="font-label-sm text-label-sm text-primary bg-primary-fixed px-space-sm py-space-xs rounded-full font-medium">
              Chỉ hiển thị khung giờ khả dụng
            </span>
          </div>

          {availableSlots.length === 0 ? (
            <div className="p-4 rounded-lg bg-surface-container-low text-center text-body-sm text-on-surface-variant">
              Hiện bác sĩ chưa có khung giờ trống khác để chuyển đổi.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-space-sm">
              {availableSlots.map((slot) => {
                const isCurrent = slot.id === appointment.slotId;
                const isSelected = slot.id === selectedSlotId;
                const remaining = Math.max(0, slot.capacity - slot.bookedCount);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={isCurrent}
                    onClick={() => {
                      setSelectedSlotId(slot.id);
                      setError('');
                    }}
                    className={`py-space-sm px-space-sm rounded-lg text-center font-label-md text-label-md tabular-nums transition-colors ${
                      isCurrent
                        ? 'bg-surface-container text-on-surface-variant ring-1 ring-outline-variant cursor-not-allowed'
                        : isSelected
                          ? 'bg-primary text-on-primary font-bold ring-2 ring-primary'
                          : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high'
                    }`}
                  >
                    <div>
                      {slot.startTime} - {slot.endTime}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        isCurrent
                          ? 'text-on-surface-variant'
                          : isSelected
                            ? 'text-primary-fixed'
                            : 'text-emerald-700'
                      }`}
                    >
                      {isCurrent ? 'Hiện tại' : `${formatDateVN(slot.date)} • Còn ${remaining}`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-error-container text-on-error-container text-body-sm font-medium flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-space-sm pt-space-sm">
          <button
            type="button"
            onClick={onClose}
            className="px-space-md py-space-sm rounded-lg bg-surface-container-low text-on-surface font-label-lg text-label-lg hover:bg-surface-container-high transition-colors"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-space-md py-space-sm rounded-lg bg-primary text-on-primary font-label-lg text-label-lg hover:bg-primary-container transition-colors"
          >
            Xác nhận đổi giờ
          </button>
        </div>
      </div>
    </div>
  );
};

interface CancelModalProps {
  appointment: Appointment | null;
  onClose: () => void;
}

const CANCEL_REASONS = [
  'Có việc bận đột xuất',
  'Tình trạng sức khỏe đã cải thiện',
  'Muốn chọn bác sĩ hoặc cơ sở khác',
  'Lý do khác',
];

/** Hop thoai xac nhan huy lich va nhap ly do. */
export const CancelAppointmentModal: React.FC<CancelModalProps> = ({
  appointment,
  onClose,
}) => {
  const { doctors, cancelAppointment, showToast } = useClinic();
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [note, setNote] = useState('');

  if (!appointment) return null;
  const doctor = doctors.find((d) => d.id === appointment.doctorId);

  const handleConfirm = async () => {
    const res = await cancelAppointment(appointment.id, reason, note);
    if (!res.ok) {
      showToast(res.error || 'Không thể hủy lịch hẹn.', 'error');
      return;
    }
    setNote('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md">
      <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md p-space-lg flex flex-col gap-space-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-space-sm text-error">
            <span className="material-symbols-outlined text-[28px]">warning</span>
            <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold">
              Xác nhận hủy lịch hẹn
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-space-xs rounded-lg text-on-surface-variant hover:bg-surface-container-low"
            aria-label="Đóng"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <p className="font-body-md text-body-md text-on-surface-variant">
          Bạn có chắc chắn muốn hủy lịch hẹn <strong>{appointment.code}</strong> với{' '}
          <strong>{doctor?.fullName}</strong> ({appointment.startTime} - {appointment.endTime},{' '}
          {formatDateVN(appointment.date)})? Chỗ khám sẽ được mở lại cho người bệnh khác.
        </p>

        <div className="flex flex-col gap-space-xs">
          <label className="font-label-md text-label-md text-on-surface font-medium">
            Lý do hủy lịch <span className="text-error">*</span>
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="px-space-md py-space-sm rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {CANCEL_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-space-xs">
          <label className="font-label-sm text-label-sm text-on-surface-variant">
            Ghi chú thêm (không bắt buộc)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Nhập lý do cụ thể..."
            className="px-space-md py-space-sm rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="flex items-center justify-end gap-space-sm pt-space-sm">
          <button
            type="button"
            onClick={onClose}
            className="px-space-md py-space-sm rounded-lg bg-surface-container-low text-on-surface font-label-lg text-label-lg hover:bg-surface-container-high transition-colors"
          >
            Giữ lại lịch
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-space-md py-space-sm rounded-lg bg-error text-on-error font-label-lg text-label-lg hover:bg-on-error-container transition-colors"
          >
            Xác nhận hủy lịch
          </button>
        </div>
      </div>
    </div>
  );
};
