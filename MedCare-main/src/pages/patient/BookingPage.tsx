import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { DateInput } from '../../components/DateInput';
import { useClinic } from '../../context/ClinicContext';
import { TODAY_DATE, TOMORROW_DATE } from '../../data/seedData';
import { formatDateVN, getDoctorDayBufferIntervals, isPastDateTime } from '../../services/scheduleRules';
import { Appointment } from '../../types/clinic';

/** Trang tim khung gio va dat lich kham. */
export const BookingPage: React.FC = () => {
  const {
    specialties,
    doctors,
    rooms,
    slots,
    currentPatient,
    bookAppointment,
    refreshSlots,
    navigate,
  } = useClinic();

  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>('all');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(TODAY_DATE);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');

  const [patientName, setPatientName] = useState(currentPatient.fullName);
  const [birthYear, setBirthYear] = useState(String(currentPatient.birthYear));
  const [phone, setPhone] = useState(currentPatient.phone);
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);
  const autoSelectedDate = useRef(false);

  useEffect(() => {
    void refreshSlots();
  }, []);

  useEffect(() => {
    if (autoSelectedDate.current || slots.length === 0) return;
    autoSelectedDate.current = true;

    const availableDates = slots
      .filter((slot) => {
        const doctor = doctors.find((item) => item.id === slot.doctorId);
        const specialty = doctor && specialties.find((item) => item.id === doctor.specialtyId);
        return (
          slot.status === 'OPEN' &&
          !slot.pendingRescheduleRequestId &&
          slot.bookedCount < slot.capacity &&
          doctor?.status === 'ACTIVE' &&
          specialty?.status === 'ACTIVE' &&
          !isPastDateTime(slot.date, slot.startTime)
        );
      })
      .map((slot) => slot.date)
      .filter((date) => date >= TODAY_DATE)
      .sort();

    if (availableDates.length > 0 && !availableDates.includes(selectedDate)) {
      setSelectedDate(availableDates[0]);
    }
  }, [slots, doctors, specialties, selectedDate]);

  const activeSpecialties = useMemo(
    () => specialties.filter((s) => s.status === 'ACTIVE'),
    [specialties]
  );

  const activeDoctors = useMemo(() => {
    return doctors.filter((d) => {
      if (d.status !== 'ACTIVE') return false;
      const spec = specialties.find((s) => s.id === d.specialtyId);
      if (spec?.status !== 'ACTIVE') return false;
      if (selectedSpecialtyId !== 'all' && d.specialtyId !== selectedSpecialtyId) return false;
      if (selectedDoctorId !== 'all' && d.id !== selectedDoctorId) return false;
      return true;
    });
  }, [doctors, specialties, selectedSpecialtyId, selectedDoctorId]);

  const doctorDropdownOptions = useMemo(() => {
    return doctors.filter(
      (doctor) => {
        const specialty = specialties.find((item) => item.id === doctor.specialtyId);
        return (
          doctor.status === 'ACTIVE' &&
          specialty?.status === 'ACTIVE' &&
          (selectedSpecialtyId === 'all' || doctor.specialtyId === selectedSpecialtyId)
        );
      }
    );
  }, [doctors, specialties, selectedSpecialtyId]);

  const selectedDoctorSpecialty = specialties.find(
    (specialty) => specialty.id === doctors.find((doctor) => doctor.id === selectedDoctorId)?.specialtyId
  );
  const selectedDoctor = doctors.find((doctor) => doctor.id === selectedDoctorId);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === selectedSlotId) || null,
    [slots, selectedSlotId]
  );

  const selectedSlotDoctor = useMemo(
    () => (selectedSlot ? doctors.find((d) => d.id === selectedSlot.doctorId) : null),
    [doctors, selectedSlot]
  );

  const selectedSlotRoom = useMemo(
    () => (selectedSlot ? rooms.find((r) => r.id === selectedSlot.roomId) : null),
    [rooms, selectedSlot]
  );

  const selectedSlotSpec = useMemo(
    () =>
      selectedSlotDoctor
        ? specialties.find((s) => s.id === selectedSlotDoctor.specialtyId)
        : null,
    [specialties, selectedSlotDoctor]
  );

  const handleResetFilters = () => {
    setSelectedSpecialtyId('all');
    setSelectedDoctorId('all');
    setSelectedDate(TODAY_DATE);
    setSelectedSlotId('');
    setFormError('');
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!selectedSlot) {
      setFormError('Vui lòng chọn một khung giờ khám còn chỗ trống trước khi xác nhận.');
      return;
    }
    const parsedYear = parseInt(birthYear, 10);
    if (!patientName.trim() || !phone.trim() || Number.isNaN(parsedYear)) {
      setFormError('Vui lòng kiểm tra lại họ tên, năm sinh và số điện thoại người bệnh.');
      return;
    }
    const res = await bookAppointment({
      slotId: selectedSlot.id,
      patientName,
      birthYear: parsedYear,
      phone,
      reason,
    });
    if (!res.ok) {
      setFormError(res.error || 'Không thể đặt lịch khám.');
      return;
    }
    if (res.appointment) {
      setConfirmedAppt(res.appointment);
      setSelectedSlotId('');
      setReason('');
    }
  };

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 font-label-sm text-label-sm uppercase tracking-wider text-primary font-semibold">
            <span className="material-symbols-outlined text-[16px]">calendar_month</span>
            <span>Đặt lịch khám trực tuyến</span>
          </span>
          <h1 className="font-headline-md text-headline-md text-on-surface mt-0.5">
            Chọn Chuyên khoa, Bác sĩ &amp; Khung giờ khám
          </h1>
        </div>
        <button
          type="button"
          onClick={handleResetFilters}
          className="self-start sm:self-auto px-space-md py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-on-surface hover:bg-surface-container-low font-label-lg text-label-lg flex items-center gap-1.5 shadow-2xs"
        >
          <span className="material-symbols-outlined text-[18px]">restart_alt</span>
          <span>Đặt lại bộ lọc</span>
        </button>
      </div>

      {/* 3-Step Filter Bar */}
      <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm grid grid-cols-1 md:grid-cols-3 gap-space-md">
        <div className="flex flex-col gap-1.5">
          <label className="font-label-md text-label-md font-semibold text-on-surface flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-on-primary text-[11px] font-bold flex items-center justify-center">
              1
            </span>
            <span>Chuyên khoa</span>
          </label>
          <select
            value={selectedSpecialtyId}
            onChange={(e) => {
              setSelectedSpecialtyId(e.target.value);
              setSelectedDoctorId('all');
              setSelectedSlotId('');
            }}
            className="h-11 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Tất cả chuyên khoa đang mở ({activeSpecialties.length})</option>
            {activeSpecialties.map((spec) => (
              <option key={spec.id} value={spec.id}>
                {spec.name} ({spec.code})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-label-md text-label-md font-semibold text-on-surface flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-on-primary text-[11px] font-bold flex items-center justify-center">
              2
            </span>
            <span>Bác sĩ phụ trách</span>
          </label>
          <select
            value={selectedDoctorId}
            onChange={(e) => {
              setSelectedDoctorId(e.target.value);
              setSelectedSlotId('');
            }}
            className="h-11 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Tất cả bác sĩ đang làm việc</option>
            {selectedDoctorId !== 'all' &&
              !doctorDropdownOptions.some((doctor) => doctor.id === selectedDoctorId) && (
                <option value={selectedDoctorId} disabled>
                  {selectedDoctor?.fullName || 'Bác sĩ'} — chuyên khoa đang tạm ngưng
                </option>
              )}
            {doctorDropdownOptions.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.fullName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-label-md text-label-md font-semibold text-on-surface flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-on-primary text-[11px] font-bold flex items-center justify-center">
              3
            </span>
            <span>Ngày khám</span>
          </label>
          <DateInput
            min={TODAY_DATE}
            value={selectedDate}
            onChange={(val) => {
              setSelectedDate(val);
              setSelectedSlotId('');
            }}
            className="h-11 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus-within:ring-2 focus-within:ring-primary tabular-nums"
          />
        </div>
      </section>

      {/* Main 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
        {/* Left 8 Cols: Active Doctors & Slots */}
        <div className="lg:col-span-8 flex flex-col gap-space-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-title-lg text-title-lg text-on-surface">
                Bác sĩ đang làm việc
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm font-bold tabular-nums">
                {activeDoctors.length} bác sĩ
              </span>
            </div>
            <span className="font-body-sm text-body-sm text-on-surface-variant tabular-nums">
              Ngày khám: <strong className="text-on-surface">{formatDateVN(selectedDate)}</strong>
            </span>
          </div>

          {activeDoctors.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center flex flex-col items-center gap-2 shadow-sm">
              <span className="material-symbols-outlined text-[40px] text-outline">
                person_search
              </span>
              <p className="font-title-md text-title-md text-on-surface">
                Không tìm thấy bác sĩ phù hợp với bộ lọc
              </p>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {selectedDoctorId !== 'all' && selectedDoctorSpecialty?.status !== 'ACTIVE'
                  ? `Chuyên khoa ${selectedDoctorSpecialty?.name || 'của bác sĩ này'} đang tạm ngưng nhận lịch. Hãy chọn bác sĩ thuộc chuyên khoa đang hoạt động.`
                  : 'Vui lòng chọn chuyên khoa khác hoặc nhấn "Đặt lại bộ lọc".'}
              </p>
            </div>
          ) : (
            activeDoctors.map((doctor) => {
              const spec = specialties.find((s) => s.id === doctor.specialtyId);
              const room = rooms.find((r) => r.id === doctor.roomId);
              const docSlots = slots
                .filter((s) => s.doctorId === doctor.id && s.date === selectedDate)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));

              return (
                <article
                  key={doctor.id}
                  className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
                    <div className="flex items-center gap-space-md">
                      <Avatar
                        src={doctor.avatarUrl}
                        name={doctor.fullName}
                        sizeClass="w-14 h-14"
                        className="ring-2 ring-primary/15"
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                            {doctor.fullName}
                          </h3>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-label-sm font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            Đang làm việc
                          </span>
                        </div>
                        <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                          {doctor.title} • {doctor.experience}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-surface-container text-primary font-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              {spec?.icon === 'health_and_safety'
                                ? 'stethoscope'
                                : spec?.icon === 'cardiology'
                                  ? 'favorite'
                                  : spec?.icon === 'orthopedics' || !spec?.icon
                                    ? 'medical_services'
                                    : spec.icon}
                            </span>
                            <span>{spec?.name}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-secondary-fixed/50 text-on-secondary-fixed font-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              meeting_room
                            </span>
                            <span>Phòng {room?.code || 'P.101'}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Time Slots Grid */}
                  <div>
                    <p className="font-label-md text-label-md text-on-surface-variant mb-space-sm flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        schedule
                      </span>
                      <span>Chọn khung giờ khám ({docSlots.length} khung):</span>
                    </p>
                    {docSlots.length === 0 ? (
                      <div className="p-3.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant">
                        Bác sĩ chưa mở khung giờ khám trong ngày {formatDateVN(selectedDate)}. Hãy thử đổi sang{' '}
                        <button
                          type="button"
                          onClick={() => setSelectedDate(TODAY_DATE)}
                          className="text-primary font-semibold hover:underline"
                        >
                          Hôm nay ({formatDateVN(TODAY_DATE)})
                        </button>{' '}
                        hoặc{' '}
                        <button
                          type="button"
                          onClick={() => setSelectedDate(TOMORROW_DATE)}
                          className="text-primary font-semibold hover:underline"
                        >
                          Ngày mai ({formatDateVN(TOMORROW_DATE)})
                        </button>
                        .
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-space-sm">
                          {docSlots.map((slot) => {
                            const remaining = Math.max(0, slot.capacity - slot.bookedCount);
                            const isFull = remaining === 0;
                            const isClosed = slot.status === 'CLOSED';
                            const isPaused = Boolean(slot.pendingRescheduleRequestId);
                            const isPast = isPastDateTime(slot.date, slot.startTime);
                            const disabled = isFull || isClosed || isPaused || isPast;
                            const isSelected = selectedSlotId === slot.id;
                            const isLow = !disabled && remaining === 1;

                            return (
                              <button
                                key={slot.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => {
                                  setSelectedSlotId(slot.id);
                                  setFormError('');
                                  setConfirmedAppt(null);
                                }}
                                className={`p-3 rounded-xl text-left transition-all border ${
                                  isSelected
                                    ? 'bg-primary text-on-primary border-primary ring-2 ring-primary/30 shadow-sm'
                                    : disabled
                                      ? 'bg-surface-container-low/70 border-outline-variant/20 text-on-surface-variant opacity-70 cursor-not-allowed'
                                      : 'bg-surface-container-low border-transparent hover:bg-surface-container-high text-on-surface'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-title-md text-title-md font-bold tabular-nums">
                                    {slot.startTime} - {slot.endTime}
                                  </span>
                                  {isPaused ? (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                                      Tạm ngừng
                                    </span>
                                  ) : isClosed ? (
                                    <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-[10px] font-bold">
                                      Đã đóng
                                    </span>
                                  ) : isPast ? (
                                    <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-[10px] font-bold">
                                      Đã qua
                                    </span>
                                  ) : isFull ? (
                                    <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[10px] font-bold">
                                      ĐÃ ĐẦY
                                    </span>
                                  ) : isLow ? (
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        isSelected
                                          ? 'bg-white/20 text-white'
                                          : 'bg-tertiary-fixed text-on-tertiary-fixed'
                                      }`}
                                    >
                                      Còn 1 chỗ
                                    </span>
                                  ) : (
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        isSelected
                                          ? 'bg-white/20 text-white'
                                          : 'bg-emerald-50 text-emerald-700'
                                      }`}
                                    >
                                      Còn chỗ
                                    </span>
                                  )}
                                </div>
                                <div
                                  className={`mt-1.5 flex items-center justify-between text-[12px] tabular-nums ${
                                    isSelected ? 'text-primary-fixed' : 'text-on-surface-variant'
                                  }`}
                                >
                                  <span>
                                    Đã đặt: {slot.bookedCount}/{slot.capacity}
                                  </span>
                                  <span className="font-semibold">
                                    {isPaused
                                      ? 'Đang điều chỉnh lịch'
                                      : isPast
                                        ? 'Quá giờ đặt'
                                        : isFull
                                          ? 'Hết chỗ'
                                          : `Còn nhận: ${remaining} chỗ`}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {(() => {
                          const buffers = getDoctorDayBufferIntervals(docSlots);
                          if (buffers.length === 0) return null;
                          return (
                            <div className="mt-2.5 px-3 py-2 rounded-lg bg-surface-container-low/70 border border-outline-variant/20 flex items-center gap-2 flex-wrap text-xs text-on-surface-variant">
                              <span className="material-symbols-outlined text-[15px] text-primary">
                                hourglass_bottom
                              </span>
                              <span className="font-semibold">
                                Thời gian đệm (không nhận đặt lịch):
                              </span>
                              {buffers.map((b) => (
                                <span
                                  key={b.afterSlotId}
                                  className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant tabular-nums"
                                >
                                  {b.startTime}–{b.endTime} ({b.minutes}p)
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                      </>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Right 4 Cols: Sticky Confirmation Summary Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 flex flex-col gap-space-md">
          {confirmedAppt && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-space-lg shadow-sm flex flex-col gap-space-sm">
              <div className="flex items-center gap-2 text-emerald-800">
                <span
                  className="material-symbols-outlined text-[26px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  verified
                </span>
                <h3 className="font-headline-sm text-headline-sm font-bold">
                  Đặt lịch thành công!
                </h3>
              </div>
              <p className="font-body-sm text-body-sm text-emerald-900">
                Mã lịch hẹn của bạn là{' '}
                <strong className="font-mono text-base tabular-nums">
                  {confirmedAppt.code}
                </strong>
                . Vui lòng có mặt trước giờ hẹn 15 phút để làm thủ tục tiếp nhận.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('appointment-detail', confirmedAppt.id)}
                  className="flex-1 py-2 px-3 rounded-lg bg-emerald-700 text-white font-label-md font-semibold hover:bg-emerald-800 transition-colors"
                >
                  Chi tiết lịch hẹn
                </button>
                <button
                  type="button"
                  onClick={() => navigate('my-appointments')}
                  className="flex-1 py-2 px-3 rounded-lg bg-white text-emerald-800 border border-emerald-300 font-label-md font-semibold hover:bg-emerald-100 transition-colors"
                >
                  Lịch hẹn của tôi
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={handleConfirmBooking}
            className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[22px] text-primary">
                  event_available
                </span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">
                  Xác nhận đặt lịch
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-primary font-label-sm font-semibold">
                Bước 6/7
              </span>
            </div>

            {/* Selected Slot Preview */}
            {selectedSlot && selectedSlotDoctor ? (
              <div className="p-space-md rounded-xl bg-primary-fixed/25 border border-primary/20 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-label-sm text-label-sm text-primary font-bold uppercase">
                    Khung giờ đã chọn
                  </span>
                  <span className="font-label-sm font-bold text-primary tabular-nums">
                    {formatDateVN(selectedSlot.date)}
                  </span>
                </div>
                <p className="font-title-lg text-title-lg text-on-surface font-bold tabular-nums">
                  {selectedSlot.startTime} - {selectedSlot.endTime}
                </p>
                <p className="font-body-sm text-body-sm text-on-surface">
                  {selectedSlotDoctor.fullName}
                </p>
                <p className="font-label-md text-label-md text-on-surface-variant">
                  {selectedSlotSpec?.name} • Phòng {selectedSlotRoom?.code}
                </p>
              </div>
            ) : (
              <div className="p-space-md rounded-xl bg-surface-container-low text-center flex flex-col items-center gap-1">
                <span className="material-symbols-outlined text-[28px] text-outline">
                  calendar_month
                </span>
                <p className="font-label-lg text-label-lg text-on-surface font-medium">
                  Chưa chọn khung giờ khám
                </p>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Nhấn vào một khung giờ còn chỗ ở danh sách bên trái.
                </p>
              </div>
            )}

            {/* Duplicate Time Rule Notice */}
            <div className="p-3 rounded-lg bg-tertiary-fixed/40 text-on-tertiary-fixed-variant text-body-sm flex items-start gap-2">
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                warning
              </span>
              <span>
                Quy định: Mỗi người bệnh không được giữ 2 lịch hẹn trùng thời gian trong cùng ngày.
              </span>
            </div>

            {/* Patient Information */}
            <div className="flex flex-col gap-space-sm pt-1 border-t border-surface-container-low">
              <div className="flex items-center justify-between">
                <span className="font-label-lg text-label-lg font-semibold text-on-surface">
                  Thông tin người bệnh
                </span>
                <span className="font-mono text-label-sm px-2 py-0.5 rounded bg-surface-container text-primary font-bold">
                  {currentPatient.patientCode}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label-sm text-label-sm text-on-surface-variant">
                  Họ và tên <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-space-sm">
                <div className="flex flex-col gap-1">
                  <label className="font-label-sm text-label-sm text-on-surface-variant">
                    Năm sinh <span className="text-error">*</span>
                  </label>
                  <input
                    type="number"
                    min={1900}
                    max={2025}
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-sm text-label-sm text-on-surface-variant">
                    Số điện thoại <span className="text-error">*</span>
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label-sm text-label-sm text-on-surface-variant">
                  Triệu chứng / Lý do khám
                </label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Mô tả ngắn triệu chứng hoặc nhu cầu khám..."
                  className="p-2.5 rounded-lg bg-surface-container-low text-on-surface font-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-body-sm font-medium flex items-start gap-2">
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                  error
                </span>
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-bold shadow-md transition-all flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <span>Xác nhận đặt lịch khám</span>
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
