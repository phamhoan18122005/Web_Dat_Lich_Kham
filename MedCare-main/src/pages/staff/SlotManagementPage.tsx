import React, { useMemo, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { useClinic } from '../../context/ClinicContext';
import { TODAY_DATE } from '../../data/seedData';
import {
  addMinutesToTime,
  ALLOWED_BUFFER_OPTIONS,
  buildAutoSlotsPreview,
  DEFAULT_BUFFER_MINUTES,
  DEFAULT_SLOT_CAPACITY,
  findDoctorBufferViolation,
  findDoctorOverlapSlot,
  FIXED_SLOT_DURATION_MINUTES,
  getDoctorDayBufferIntervals,
  isPastDateTime,
  MAX_SLOT_CAPACITY,
} from '../../services/scheduleRules';
import { BufferOptionMinutes, TimeSlot } from '../../types/clinic';

export const SlotManagementPage: React.FC = () => {
  const {
    slots,
    doctors,
    specialties,
    rooms,
    conflictingSlotIds,
    pendingRescheduleCount,
    createSlot,
    updateSlot,
    toggleSlotStatus,
    autoGenerateSlots,
    navigate,
    showToast,
  } = useClinic();

  const [dateFilter, setDateFilter] = useState<string>(TODAY_DATE);
  const [specFilter, setSpecFilter] = useState<string>('all');
  const [doctorFilter, setDoctorFilter] = useState<string>('all');
  const [sessionFilter, setSessionFilter] = useState<'all' | 'morning' | 'afternoon'>('all');
  const [dismissedConflictAlert, setDismissedConflictAlert] = useState(false);

  // Create / Edit Drawer State (cố định 30 phút, sức chứa tối đa 3)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimeSlot | null>(null);
  const [formDoctorId, setFormDoctorId] = useState(doctors[0]?.id || '');
  const [formDate, setFormDate] = useState(TODAY_DATE);
  const [formStart, setFormStart] = useState('08:30');
  const [formCapacity, setFormCapacity] = useState(DEFAULT_SLOT_CAPACITY);

  const formEnd = addMinutesToTime(formStart, FIXED_SLOT_DURATION_MINUTES);

  // Auto-generate Modal State
  const [autoModalOpen, setAutoModalOpen] = useState(false);
  const [autoDocId, setAutoDocId] = useState(doctors[0]?.id || '');
  const [autoDate, setAutoDate] = useState(TODAY_DATE);
  const [autoWindowStart, setAutoWindowStart] = useState('08:00');
  const [autoWindowEnd, setAutoWindowEnd] = useState('11:30');
  const [autoBufferMinutes, setAutoBufferMinutes] = useState<BufferOptionMinutes>(
    DEFAULT_BUFFER_MINUTES
  );
  const [autoCapacity, setAutoCapacity] = useState(DEFAULT_SLOT_CAPACITY);

  const filteredSlots = useMemo(() => {
    return slots
      .filter((slot) => {
        if (dateFilter && slot.date !== dateFilter) return false;
        const doc = doctors.find((d) => d.id === slot.doctorId);
        if (specFilter !== 'all' && doc?.specialtyId !== specFilter) return false;
        if (doctorFilter !== 'all' && slot.doctorId !== doctorFilter) return false;
        const hour = parseInt(slot.startTime.split(':')[0], 10);
        if (sessionFilter === 'morning' && hour >= 12) return false;
        if (sessionFilter === 'afternoon' && hour < 12) return false;
        return true;
      })
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  }, [slots, doctors, dateFilter, specFilter, doctorFilter, sessionFilter]);

  const metrics = useMemo(() => {
    const totalCapacity = filteredSlots.reduce((acc, s) => acc + s.capacity, 0);
    const totalBooked = filteredSlots.reduce((acc, s) => acc + s.bookedCount, 0);
    const openCount = filteredSlots.filter(
      (s) =>
        s.status === 'OPEN' &&
        !s.pendingRescheduleRequestId &&
        s.bookedCount < s.capacity &&
        !isPastDateTime(s.date, s.startTime)
    ).length;
    const fullCount = filteredSlots.filter((s) => s.bookedCount >= s.capacity).length;
    const pausedCount = filteredSlots.filter((s) => Boolean(s.pendingRescheduleRequestId)).length;
    const closedCount = filteredSlots.filter((s) => s.status === 'CLOSED').length;
    return { totalCapacity, totalBooked, openCount, fullCount, pausedCount, closedCount };
  }, [filteredSlots]);

  const doctorBufferIntervals = useMemo(() => {
    if (doctorFilter === 'all' || !dateFilter) return [];
    const docDaySlots = slots.filter(
      (s) => s.doctorId === doctorFilter && s.date === dateFilter
    );
    return getDoctorDayBufferIntervals(docDaySlots);
  }, [slots, doctorFilter, dateFilter]);

  const firstConflictSlot = useMemo(
    () => slots.find((s) => conflictingSlotIds.has(s.id)) || null,
    [slots, conflictingSlotIds]
  );

  // Live validation inside drawer
  const liveBookedLimit = editingSlot ? editingSlot.bookedCount : 0;
  const isCoreFieldsLocked = liveBookedLimit > 0;
  const liveTimeOrderInvalid = formEnd <= formStart;
  const liveCapacityInvalid =
    formCapacity < liveBookedLimit ||
    formCapacity < 1 ||
    formCapacity > MAX_SLOT_CAPACITY;
  const livePastTime =
    !isCoreFieldsLocked && isPastDateTime(formDate, formStart);

  const liveOverlapSlot = useMemo(() => {
    if (liveTimeOrderInvalid || isCoreFieldsLocked) return null;
    return findDoctorOverlapSlot(
      slots,
      formDoctorId,
      formDate,
      formStart,
      formEnd,
      editingSlot?.id
    );
  }, [
    slots,
    editingSlot,
    formDoctorId,
    formDate,
    formStart,
    formEnd,
    liveTimeOrderInvalid,
    isCoreFieldsLocked,
  ]);

  const liveBufferViolation = useMemo(() => {
    if (liveTimeOrderInvalid || isCoreFieldsLocked || liveOverlapSlot) return null;
    return findDoctorBufferViolation(
      slots,
      formDoctorId,
      formDate,
      formStart,
      formEnd,
      DEFAULT_BUFFER_MINUTES,
      editingSlot?.id
    );
  }, [
    slots,
    editingSlot,
    formDoctorId,
    formDate,
    formStart,
    formEnd,
    liveTimeOrderInvalid,
    isCoreFieldsLocked,
    liveOverlapSlot,
  ]);

  const autoPreview = useMemo(
    () =>
      buildAutoSlotsPreview({
        slots,
        doctorId: autoDocId,
        date: autoDate,
        windowStart: autoWindowStart,
        windowEnd: autoWindowEnd,
        bufferMinutes: autoBufferMinutes,
      }),
    [slots, autoDocId, autoDate, autoWindowStart, autoWindowEnd, autoBufferMinutes]
  );

  const openCreateDrawer = () => {
    setEditingSlot(null);
    setFormDoctorId(doctors.find((d) => d.status === 'ACTIVE')?.id || doctors[0]?.id || '');
    setFormDate(dateFilter && dateFilter >= TODAY_DATE ? dateFilter : TODAY_DATE);
    setFormStart('10:30');
    setFormCapacity(DEFAULT_SLOT_CAPACITY);
    setDrawerOpen(true);
  };

  const openEditDrawer = (slot: TimeSlot) => {
    setEditingSlot(slot);
    setFormDoctorId(slot.doctorId);
    setFormDate(slot.date);
    setFormStart(slot.startTime);
    setFormCapacity(Math.min(MAX_SLOT_CAPACITY, slot.capacity));
    setDrawerOpen(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      liveTimeOrderInvalid ||
      liveCapacityInvalid ||
      livePastTime ||
      liveOverlapSlot ||
      liveBufferViolation
    ) {
      return;
    }

    if (editingSlot) {
      const res = await updateSlot(editingSlot.id, {
        doctorId: isCoreFieldsLocked ? undefined : formDoctorId,
        date: isCoreFieldsLocked ? undefined : formDate,
        startTime: isCoreFieldsLocked ? undefined : formStart,
        endTime: isCoreFieldsLocked ? undefined : formEnd,
        capacity: formCapacity,
      });
      if (!res.ok) {
        showToast(res.error || 'Không thể cập nhật khung khám.', 'error');
        return;
      }
    } else {
      const res = await createSlot({
        doctorId: formDoctorId,
        date: formDate,
        startTime: formStart,
        endTime: formEnd,
        capacity: formCapacity,
        bufferMinutes: DEFAULT_BUFFER_MINUTES,
      });
      if (!res.ok) {
        showToast(res.error || 'Không thể tạo khung khám.', 'error');
        return;
      }
    }
    setDrawerOpen(false);
  };

  const handleAutoGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (autoPreview.windowError || autoPreview.validCount === 0) {
      showToast(
        autoPreview.windowError || 'Không có khung khám hợp lệ để tạo tự động.',
        'error'
      );
      return;
    }
    const res = await autoGenerateSlots({
      doctorId: autoDocId,
      date: autoDate,
      windowStart: autoWindowStart,
      windowEnd: autoWindowEnd,
      bufferMinutes: autoBufferMinutes,
      capacity: autoCapacity,
    });
    if (res.ok) {
      setAutoModalOpen(false);
    }
  };

  const overlapDoctor = liveOverlapSlot
    ? doctors.find((d) => d.id === liveOverlapSlot.doctorId)
    : null;
  const overlapRoom = liveOverlapSlot
    ? rooms.find((r) => r.id === liveOverlapSlot.roomId)
    : null;

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Top Banner */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-space-md bg-surface-container-lowest p-space-lg rounded-xl shadow-sm">
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center gap-space-xs text-primary font-label-md">
            <span className="material-symbols-outlined text-[16px]">schedule</span>
            <span className="uppercase tracking-wider font-semibold">
              Điều phối lịch lâm sàng • Chuẩn 30 phút / Tối đa 3 BN
            </span>
          </div>
          <h1 className="font-headline-md text-headline-md text-on-surface">
            Lập lịch &amp; Quản lý Khung khám chi tiết
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Mỗi khung cố định {FIXED_SLOT_DURATION_MINUTES} phút, sức chứa tối đa{' '}
            {MAX_SLOT_CAPACITY} bệnh nhân và thời gian đệm mặc định{' '}
            {DEFAULT_BUFFER_MINUTES} phút giữa các khung của cùng bác sĩ.
          </p>
        </div>
        <div className="flex items-center gap-space-sm flex-wrap">
          <button
            type="button"
            onClick={() => {
              setAutoDate(dateFilter && dateFilter >= TODAY_DATE ? dateFilter : TODAY_DATE);
              setAutoModalOpen(true);
            }}
            className="flex items-center gap-space-xs px-space-md py-2.5 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-lg font-label-lg transition-all shadow-sm"
          >
            <span className="material-symbols-outlined text-title-md text-primary">
              auto_fix_high
            </span>
            <span>Tạo khung tự động</span>
          </button>
          <button
            type="button"
            onClick={openCreateDrawer}
            className="flex items-center gap-space-xs px-space-md py-2.5 bg-primary hover:bg-primary-container text-on-primary rounded-lg font-label-lg transition-all shadow-md"
          >
            <span className="material-symbols-outlined text-title-md">add_circle</span>
            <span>Tạo khung khám mới</span>
          </button>
        </div>
      </section>

      {/* Pending Reschedule Banner */}
      {pendingRescheduleCount > 0 && (
        <div className="bg-tertiary-fixed/40 border border-tertiary-container/35 rounded-xl px-space-lg py-space-md flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-tertiary">swap_horiz</span>
            <p className="font-body-sm text-on-surface">
              Đang có <strong>{pendingRescheduleCount} yêu cầu đổi lịch từ Bác sĩ</strong> chưa
              xử lý xong. Các khung cũ liên quan đang ở trạng thái tạm ngừng nhận lịch mới.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('reschedule-requests')}
            className="px-3.5 py-2 rounded-lg bg-tertiary-container text-on-tertiary font-label-md font-semibold hover:opacity-90 shrink-0 self-start sm:self-auto"
          >
            Mở hàng đợi đổi lịch
          </button>
        </div>
      )}

      {/* Realtime Conflict Alert */}
      {firstConflictSlot && !dismissedConflictAlert && (
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-space-md bg-error-container/45 p-space-md rounded-xl shadow-sm">
          <div className="flex items-start gap-space-md">
            <div className="w-10 h-10 rounded-full bg-error text-on-error flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg">warning</span>
            </div>
            <div className="flex flex-col gap-space-xs">
              <div className="flex items-center gap-space-xs flex-wrap">
                <span className="font-title-md text-title-md text-on-error-container font-bold">
                  Cảnh báo phát hiện xung đột lịch làm việc
                </span>
                <span className="px-2 py-0.5 rounded-full bg-error text-on-error font-label-sm">
                  Độ ưu tiên cao
                </span>
              </div>
              <p className="font-body-md text-body-md text-on-surface">
                Bác sĩ{' '}
                <strong>
                  {doctors.find((d) => d.id === firstConflictSlot.doctorId)?.fullName}
                </strong>{' '}
                đang có khung giờ{' '}
                <strong>
                  {firstConflictSlot.startTime} - {firstConflictSlot.endTime}
                </strong>{' '}
                ngày <strong>{firstConflictSlot.date}</strong> bị trùng giờ với khung khác.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-space-xs shrink-0">
            <button
              type="button"
              onClick={() => openEditDrawer(firstConflictSlot)}
              className="px-space-md py-1.5 rounded-lg bg-surface-container-lowest text-on-surface font-label-md font-semibold hover:bg-surface-container transition-all"
            >
              Xem khung
            </button>
            <button
              type="button"
              onClick={() => setDismissedConflictAlert(true)}
              className="p-1 rounded-full text-on-surface-variant hover:text-on-surface"
              title="Đóng cảnh báo"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>
      )}

      {/* Filters & Mini KPI Strip */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-space-md">
        <div className="xl:col-span-8 bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-space-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-sm">
            <div className="flex flex-col gap-1">
              <label className="font-label-sm text-on-surface-variant">Ngày khám</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm tabular-nums"
                />
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter('')}
                    className="h-10 px-2.5 rounded-lg bg-surface-container text-on-surface text-xs font-semibold"
                  >
                    Tất cả
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label-sm text-on-surface-variant">Chuyên khoa</label>
              <select
                value={specFilter}
                onChange={(e) => setSpecFilter(e.target.value)}
                className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm"
              >
                <option value="all">Tất cả chuyên khoa</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label-sm text-on-surface-variant">Bác sĩ</label>
              <select
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
                className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm"
              >
                <option value="all">Tất cả bác sĩ</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1 flex-wrap">
            {(
              [
                { id: 'all', label: 'Tất cả ca' },
                { id: 'morning', label: 'Ca sáng (< 12:00)' },
                { id: 'afternoon', label: 'Ca chiều (≥ 12:00)' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSessionFilter(s.id)}
                className={`px-3 py-1.5 rounded-lg font-label-md font-semibold transition-colors ${
                  sessionFilter === s.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 grid grid-cols-2 gap-space-sm">
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-center">
            <span className="font-label-sm text-on-surface-variant">Tổng công suất</span>
            <p className="font-headline-md text-primary font-bold tabular-nums mt-0.5">
              {metrics.totalBooked}/{metrics.totalCapacity}
            </p>
            <span className="font-label-sm text-on-surface-variant">lượt đã đặt / tổng chỗ</span>
          </div>
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-center gap-1">
            <span className="font-label-sm text-on-surface-variant">Trạng thái khung</span>
            <div className="flex items-center gap-2 text-xs font-bold tabular-nums flex-wrap">
              <span className="text-primary">Mở: {metrics.openCount}</span>
              <span className="text-error">Đầy: {metrics.fullCount}</span>
              {metrics.pausedCount > 0 && (
                <span className="text-tertiary">Tạm ngừng: {metrics.pausedCount}</span>
              )}
              <span className="text-outline">Khóa: {metrics.closedCount}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Buffer Timeline Strip when filtering by specific Doctor & Date */}
      {doctorBufferIntervals.length > 0 && (
        <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-2">
          <div className="flex items-center gap-2 font-label-md font-semibold text-on-surface">
            <span className="material-symbols-outlined text-[18px] text-primary">
              hourglass_bottom
            </span>
            <span>
              Khoảng thời gian đệm không nhận đặt lịch trong ngày {dateFilter}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {doctorBufferIntervals.map((gap) => (
              <span
                key={gap.afterSlotId}
                className="px-2.5 py-1 rounded-lg bg-surface-container-low text-on-surface-variant font-label-sm tabular-nums"
              >
                {gap.startTime} – {gap.endTime} ({gap.minutes} phút đệm)
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Slot Scheduling Matrix Grid */}
      {filteredSlots.length === 0 ? (
        <section className="bg-surface-container-lowest rounded-xl p-space-xl text-center shadow-sm flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-[42px] text-outline">
            event_busy
          </span>
          <p className="font-title-md text-on-surface">
            Không có khung khám nào phù hợp bộ lọc hiện tại
          </p>
          <p className="font-body-sm text-on-surface-variant">
            Bạn có thể tạo khung khám mới hoặc dùng tính năng &quot;Tạo khung tự động&quot;.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-space-md">
          {filteredSlots.map((slot) => {
            const doc = doctors.find((d) => d.id === slot.doctorId);
            const room = rooms.find((r) => r.id === slot.roomId);
            const isConflict = conflictingSlotIds.has(slot.id);
            const isClosed = slot.status === 'CLOSED';
            const isPaused = Boolean(slot.pendingRescheduleRequestId);
            const isFull = slot.bookedCount >= slot.capacity;
            const isPast = isPastDateTime(slot.date, slot.startTime);
            const remaining = Math.max(0, slot.capacity - slot.bookedCount);
            const loadPct = Math.min(
              100,
              Math.round((slot.bookedCount / Math.max(1, slot.capacity)) * 100)
            );
            const bufferVal = slot.bufferMinutes ?? DEFAULT_BUFFER_MINUTES;

            const accentBar = isConflict
              ? 'bg-tertiary-container'
              : isPaused
                ? 'bg-amber-500'
                : isClosed || isPast
                  ? 'bg-outline'
                  : isFull
                    ? 'bg-error'
                    : 'bg-primary';

            const cardStyle = isConflict
              ? 'bg-surface-container-lowest ring-2 ring-tertiary-container/40'
              : isPaused
                ? 'bg-amber-50/40 border border-amber-300'
                : isClosed || isPast
                  ? 'bg-surface-container-low/70 border border-outline-variant/30 opacity-85'
                  : isFull
                    ? 'bg-surface-container-lowest border border-error-container'
                    : 'bg-surface-container-lowest border border-surface-container-high';

            return (
              <article
                key={slot.id}
                className={`rounded-xl p-space-md shadow-sm flex flex-col justify-between relative overflow-hidden hover:shadow-md transition-all ${cardStyle}`}
              >
                <div className={`absolute top-0 left-0 right-0 h-1.5 ${accentBar}`} />

                <div className="flex flex-col gap-space-sm pt-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`font-title-lg font-bold tracking-tight tabular-nums ${
                          isClosed ? 'text-on-surface-variant line-through' : 'text-on-surface'
                        }`}
                      >
                        {slot.startTime} - {slot.endTime}
                      </span>
                      <span className="block font-label-sm text-on-surface-variant tabular-nums">
                        Ngày: {slot.date} • Đệm {bufferVal}p
                      </span>
                    </div>

                    {isConflict ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm font-bold shrink-0">
                        <span className="material-symbols-outlined text-[14px]">warning</span>
                        TRÙNG GIỜ
                      </span>
                    ) : isPaused ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-label-sm font-bold shrink-0">
                        TẠM NGƯNG
                      </span>
                    ) : isClosed ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-highest text-on-surface-variant font-label-sm font-bold shrink-0">
                        <span className="material-symbols-outlined text-[14px]">lock</span>
                        CLOSED
                      </span>
                    ) : isPast ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-highest text-on-surface-variant font-label-sm font-bold shrink-0">
                        ĐÃ QUA
                      </span>
                    ) : isFull ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-sm font-bold shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-error" />
                        ĐÃ ĐẦY
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 text-primary font-label-sm font-bold shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                        OPEN
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-space-sm pt-1">
                    <Avatar
                      src={doc?.avatarUrl}
                      name={doc?.fullName || 'BS'}
                      sizeClass="w-10 h-10"
                      className={isClosed ? 'grayscale' : ''}
                    />
                    <div className="min-w-0">
                      <p className="font-title-md text-on-surface font-semibold truncate">
                        {doc?.fullName}
                      </p>
                      <p className="font-label-sm text-on-surface-variant truncate">
                        Phòng {room?.code} • {doc?.code}
                      </p>
                    </div>
                  </div>

                  <div className="p-space-sm bg-surface-container-low rounded-lg flex flex-col gap-1.5">
                    <div className="grid grid-cols-3 text-center border-b border-surface-container pb-1.5 tabular-nums">
                      <div>
                        <span className="font-label-sm text-on-surface-variant block">
                          Sức chứa
                        </span>
                        <span className="font-title-md font-bold text-on-surface">
                          {slot.capacity}
                        </span>
                      </div>
                      <div>
                        <span className="font-label-sm text-on-surface-variant block">
                          Đã đặt
                        </span>
                        <span
                          className={`font-title-md font-bold ${
                            isFull ? 'text-error' : 'text-primary'
                          }`}
                        >
                          {slot.bookedCount}
                        </span>
                      </div>
                      <div>
                        <span className="font-label-sm text-on-surface-variant block">
                          Còn nhận
                        </span>
                        <span
                          className={`font-title-md font-bold ${
                            remaining === 0 ? 'text-error' : 'text-on-surface'
                          }`}
                        >
                          {remaining}
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isClosed || isPast
                            ? 'bg-outline'
                            : isPaused
                              ? 'bg-amber-500'
                              : isFull
                                ? 'bg-error'
                                : 'bg-primary'
                        }`}
                        style={{ width: `${loadPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-label-sm text-on-surface-variant tabular-nums">
                      <span
                        className={
                          isPaused
                            ? 'text-amber-800 font-semibold'
                            : isFull
                              ? 'text-error font-semibold'
                              : 'text-primary font-semibold'
                        }
                      >
                        {isConflict
                          ? 'Xung đột trùng giờ BS'
                          : isPaused
                            ? 'Chờ BS đổi lịch (ngừng nhận mới)'
                            : isFull
                              ? 'ĐÃ ĐẦY (3/3 BN)'
                              : `Còn nhận: ${remaining} chỗ`}
                      </span>
                      <span>Tải: {loadPct}%</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-space-md mt-space-md border-t border-surface-container-low">
                  <button
                    type="button"
                    onClick={() => openEditDrawer(slot)}
                    title={
                      slot.bookedCount > 0
                        ? `Chỉ điều chỉnh sức chứa (đã khóa BS/Ngày/Giờ vì có ${slot.bookedCount} bệnh nhân)`
                        : 'Sửa khung khám'
                    }
                    className="p-2 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors flex items-center gap-1 font-label-md"
                  >
                    <span className="material-symbols-outlined text-[18px]">edit</span>
                    <span>Sửa</span>
                  </button>

                  {isPaused ? (
                    <button
                      type="button"
                      onClick={() => navigate('reschedule-requests')}
                      className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 font-label-md font-semibold transition-colors flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                      <span>Xử lý đổi lịch</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleSlotStatus(slot.id)}
                      className={`px-3 py-1.5 rounded-lg font-label-md font-semibold transition-colors flex items-center gap-1 ${
                        isClosed
                          ? 'bg-primary text-on-primary hover:bg-primary-container'
                          : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {isClosed ? 'lock_open' : 'lock'}
                      </span>
                      <span>{isClosed ? 'Mở lại khung' : 'Đóng khung'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Slide-over Create / Edit Slot Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-on-surface/40 backdrop-blur-xs">
          <form
            onSubmit={handleSaveSlot}
            className="w-full max-w-lg h-full bg-surface-container-lowest shadow-2xl flex flex-col justify-between overflow-y-auto"
          >
            <div>
              <div className="p-space-lg border-b border-surface-container flex items-center justify-between">
                <div className="flex items-center gap-space-sm">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined">more_time</span>
                  </div>
                  <div>
                    <h3 className="font-title-lg font-bold text-on-surface">
                      {editingSlot ? 'Cập nhật khung khám' : 'Tạo khung khám mới'}
                    </h3>
                    <span className="font-label-sm text-on-surface-variant">
                      Thời lượng cố định {FIXED_SLOT_DURATION_MINUTES} phút • Sức chứa tối đa{' '}
                      {MAX_SLOT_CAPACITY} bệnh nhân
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1 rounded-full text-on-surface-variant hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="p-space-lg flex flex-col gap-space-md">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-label-lg font-semibold text-on-surface">
                      1. Bác sĩ tiếp nhận <span className="text-error">*</span>
                    </label>
                    {isCoreFieldsLocked && (
                      <span className="font-label-sm font-semibold flex items-center gap-1 text-tertiary">
                        <span className="material-symbols-outlined text-[14px]">lock</span>
                        Đã khóa (Có {liveBookedLimit} khách đặt)
                      </span>
                    )}
                  </div>
                  <select
                    disabled={isCoreFieldsLocked}
                    value={formDoctorId}
                    onChange={(e) => setFormDoctorId(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.fullName} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="font-label-md font-semibold text-on-surface">
                    2. Ngày khám (YYYY-MM-DD) <span className="text-error">*</span>
                  </label>
                  <input
                    type="date"
                    min={isCoreFieldsLocked ? undefined : TODAY_DATE}
                    disabled={isCoreFieldsLocked}
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md tabular-nums disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                <div className="grid grid-cols-2 gap-space-md">
                  <div className="flex flex-col gap-1.5">
                    <label className="font-label-md font-semibold text-on-surface">
                      3. Giờ bắt đầu *
                    </label>
                    <input
                      type="time"
                      disabled={isCoreFieldsLocked}
                      value={formStart}
                      onChange={(e) => setFormStart(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-md tabular-nums disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="font-label-md font-semibold text-on-surface">
                      4. Giờ kết thúc (cố định +30p)
                    </label>
                    <input
                      type="time"
                      readOnly
                      disabled={isCoreFieldsLocked}
                      value={formEnd}
                      className="w-full h-10 px-3 rounded-lg bg-surface-container text-on-surface-variant font-body-md tabular-nums cursor-not-allowed"
                    />
                  </div>
                </div>

                {livePastTime && (
                  <div className="p-3 rounded-lg bg-error-container text-on-error-container font-label-sm font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">history</span>
                    <span>Không thể tạo hoặc đặt khung khám sang thời điểm đã qua.</span>
                  </div>
                )}

                {liveTimeOrderInvalid && (
                  <div className="p-3 rounded-lg bg-error-container text-on-error-container font-label-sm font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">error</span>
                    <span>Ràng buộc: Giờ kết thúc phải lớn hơn giờ bắt đầu!</span>
                  </div>
                )}

                {liveOverlapSlot && (
                  <div className="p-space-md rounded-lg bg-error-container/55 border border-error/30 flex items-start gap-space-sm">
                    <span className="material-symbols-outlined text-error text-[22px] shrink-0">
                      crisis_alert
                    </span>
                    <div className="flex flex-col gap-1">
                      <span className="font-label-md font-bold text-on-error-container">
                        Phát hiện trùng lịch trực của Bác sĩ — KHÔNG CHO LƯU
                      </span>
                      <p className="font-body-sm text-on-surface">
                        Bác sĩ {overlapDoctor?.code} đã có lịch{' '}
                        <strong>
                          {liveOverlapSlot.startTime} - {liveOverlapSlot.endTime}
                        </strong>{' '}
                        tại <strong>{overlapRoom?.code}</strong> trong ngày {formDate}.
                      </p>
                    </div>
                  </div>
                )}

                {liveBufferViolation && (
                  <div className="p-space-md rounded-lg bg-tertiary-fixed/50 border border-tertiary-container/35 flex items-start gap-space-sm">
                    <span className="material-symbols-outlined text-tertiary text-[22px] shrink-0">
                      hourglass_bottom
                    </span>
                    <div className="flex flex-col gap-1">
                      <span className="font-label-md font-bold text-on-tertiary-fixed">
                        Vi phạm thời gian đệm tối thiểu {liveBufferViolation.requiredGap} phút
                      </span>
                      <p className="font-body-sm text-on-surface">
                        Khung mới chỉ cách khung{' '}
                        <strong>
                          {liveBufferViolation.slot.startTime} - {liveBufferViolation.slot.endTime}
                        </strong>{' '}
                        đúng {liveBufferViolation.actualGap} phút (yêu cầu tối thiểu{' '}
                        {liveBufferViolation.requiredGap} phút).
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 p-space-sm bg-surface-container-low rounded-lg border border-surface-container">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-label-md font-semibold text-on-surface">
                      5. Sức chứa tối đa (1–{MAX_SLOT_CAPACITY} bệnh nhân) *
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="font-label-sm text-on-surface-variant">
                        Đã đặt: <strong className="text-primary">{liveBookedLimit}</strong>
                      </span>
                      <span className="font-label-sm text-primary font-bold px-2 py-0.5 rounded bg-surface-container-lowest tabular-nums">
                        {formCapacity}/{MAX_SLOT_CAPACITY} BN
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-space-sm">
                    <input
                      type="range"
                      min={1}
                      max={MAX_SLOT_CAPACITY}
                      value={formCapacity}
                      onChange={(e) => setFormCapacity(parseInt(e.target.value, 10))}
                      className="w-full accent-primary cursor-pointer"
                    />
                    <input
                      type="number"
                      min={1}
                      max={MAX_SLOT_CAPACITY}
                      value={formCapacity}
                      onChange={(e) =>
                        setFormCapacity(
                          Math.max(
                            1,
                            Math.min(MAX_SLOT_CAPACITY, parseInt(e.target.value, 10) || 1)
                          )
                        )
                      }
                      className="w-16 h-10 text-center font-bold bg-surface-container-lowest rounded-lg border border-outline-variant/30 tabular-nums"
                    />
                  </div>
                  <div
                    className={`p-2 rounded-lg font-label-sm flex items-center gap-1.5 ${
                      liveCapacityInvalid
                        ? 'bg-error-container text-on-error-container font-bold'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">shield</span>
                    <span>
                      Ràng buộc: {liveBookedLimit} ≤ Capacity ≤ {MAX_SLOT_CAPACITY} bệnh nhân.
                    </span>
                  </div>
                </div>

                {isCoreFieldsLocked && (
                  <div className="p-space-sm rounded-lg bg-amber-50 border border-amber-200 flex flex-col gap-1.5 text-label-sm text-amber-950">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold flex items-center gap-1">
                        <span className="material-symbols-outlined text-[16px] text-amber-700">
                          lock
                        </span>
                        Khung đã có {liveBookedLimit} bệnh nhân đặt lịch
                      </span>
                    </div>
                    <p className="leading-relaxed text-amber-900">
                      Hệ thống <strong>khóa cố định Bác sĩ, Ngày và Giờ khám</strong> để không
                      làm thay đổi tự động lịch hẹn của bệnh nhân. Nếu cần điều chỉnh giờ/ngày,
                      Bác sĩ cần gửi đề xuất qua luồng <strong>Đổi lịch khám</strong> để nhân
                      viên liên hệ từng người bệnh.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="p-space-lg border-t border-surface-container flex items-center justify-between gap-space-sm bg-surface-container-low/40">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-space-md py-2.5 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container font-label-lg"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={
                  liveTimeOrderInvalid ||
                  liveCapacityInvalid ||
                  livePastTime ||
                  Boolean(liveOverlapSlot) ||
                  Boolean(liveBufferViolation)
                }
                className="px-space-lg py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg font-semibold shadow-md flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>Lưu khung khám</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Auto-generate Slots Modal with Buffer Config & Live Preview */}
      {autoModalOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md overflow-y-auto">
          <form
            onSubmit={handleAutoGenerate}
            className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-2xl p-space-lg flex flex-col gap-space-md my-auto"
          >
            <div className="flex items-center justify-between border-b border-surface-container pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">auto_fix_high</span>
                <div>
                  <h3 className="font-title-lg font-bold text-on-surface">
                    Tạo khung khám tự động (30 phút / khung)
                  </h3>
                  <p className="font-label-sm text-on-surface-variant">
                    Tự động chia khung 30 phút theo thời gian làm việc + thời gian đệm &amp; xem trước trước khi lưu
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAutoModalOpen(false)}
                className="p-1 rounded-full hover:bg-surface-container"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
              <div className="flex flex-col gap-1">
                <label className="font-label-md font-semibold">Bác sĩ</label>
                <select
                  value={autoDocId}
                  onChange={(e) => setAutoDocId(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface"
                >
                  {doctors
                    .filter((d) => d.status === 'ACTIVE')
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.fullName} ({d.code})
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-md font-semibold">Ngày áp dụng</label>
                <input
                  type="date"
                  min={TODAY_DATE}
                  value={autoDate}
                  onChange={(e) => setAutoDate(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-sm items-end">
              <div className="flex flex-col gap-1">
                <label className="font-label-sm font-semibold">Từ giờ</label>
                <input
                  type="time"
                  value={autoWindowStart}
                  onChange={(e) => setAutoWindowStart(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-sm font-semibold">Đến giờ</label>
                <input
                  type="time"
                  value={autoWindowEnd}
                  onChange={(e) => setAutoWindowEnd(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-sm font-semibold">Thời gian đệm</label>
                <select
                  value={autoBufferMinutes}
                  onChange={(e) =>
                    setAutoBufferMinutes(Number(e.target.value) as BufferOptionMinutes)
                  }
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-semibold"
                >
                  {ALLOWED_BUFFER_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt} phút {opt === DEFAULT_BUFFER_MINUTES ? '(Mặc định)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-sm font-semibold">
                  Sức chứa (1–{MAX_SLOT_CAPACITY})
                </label>
                <input
                  type="number"
                  min={1}
                  max={MAX_SLOT_CAPACITY}
                  value={autoCapacity}
                  onChange={(e) =>
                    setAutoCapacity(
                      Math.max(1, Math.min(MAX_SLOT_CAPACITY, parseInt(e.target.value, 10) || 1))
                    )
                  }
                  className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface tabular-nums font-bold"
                />
              </div>
            </div>

            {/* Quick Working Window Presets */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-label-sm text-on-surface-variant">Mẫu nhanh:</span>
              <button
                type="button"
                onClick={() => {
                  setAutoWindowStart('08:00');
                  setAutoWindowEnd('11:30');
                }}
                className="px-2.5 py-1 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-semibold"
              >
                Ca sáng (08:00–11:30)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoWindowStart('13:30');
                  setAutoWindowEnd('17:00');
                }}
                className="px-2.5 py-1 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-semibold"
              >
                Ca chiều (13:30–17:00)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoWindowStart('08:00');
                  setAutoWindowEnd('17:00');
                }}
                className="px-2.5 py-1 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-semibold"
              >
                Cả ngày (08:00–17:00)
              </button>
            </div>

            {/* Live Preview List */}
            <div className="rounded-xl bg-surface-container-low p-space-md flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-label-md font-bold text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px] text-primary">
                    preview
                  </span>
                  Bản xem trước các khung sẽ tạo
                </span>
                <span className="font-label-sm tabular-nums text-on-surface-variant">
                  Hợp lệ:{' '}
                  <strong className="text-emerald-700">{autoPreview.validCount} khung</strong> • Bỏ
                  qua: <strong className="text-error">{autoPreview.skippedCount}</strong>
                </span>
              </div>

              {autoPreview.windowError ? (
                <p className="text-body-sm text-error font-semibold">{autoPreview.windowError}</p>
              ) : autoPreview.items.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">
                  Không sinh được khung 30 phút nào trong khoảng thời gian đã chọn.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
                  {autoPreview.items.map((item) => {
                    const isValid = item.status === 'VALID';
                    return (
                      <div
                        key={item.startTime}
                        className={`p-2.5 rounded-lg border text-xs flex flex-col gap-0.5 ${
                          isValid
                            ? 'bg-surface-container-lowest border-emerald-200'
                            : 'bg-surface-container border-outline-variant/40 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-on-surface tabular-nums">
                            {item.startTime} – {item.endTime}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                              isValid
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-error-container text-on-error-container'
                            }`}
                          >
                            {isValid ? `Sẽ tạo • ${autoCapacity} BN` : 'Bỏ qua'}
                          </span>
                        </div>
                        <span className="text-on-surface-variant tabular-nums">
                          {isValid
                            ? `Giờ đệm ${autoBufferMinutes}p sau khung: ${item.endTime}–${item.bufferEndTime}`
                            : item.reason}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAutoModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-surface-container-low text-on-surface font-label-lg"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={Boolean(autoPreview.windowError) || autoPreview.validCount === 0}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Tạo {autoPreview.validCount} khung hợp lệ
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
