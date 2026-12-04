import React, { useMemo, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { useClinic } from '../../context/ClinicContext';
import { TODAY_DATE, TOMORROW_DATE } from '../../data/seedData';
import {
  addMinutesToTime,
  DEFAULT_BUFFER_MINUTES,
  findDoctorBufferViolation,
  findDoctorOverlapSlot,
  getDoctorDayBufferIntervals,
  isPastDateTime,
} from '../../services/scheduleRules';
import { RescheduleRequestStatus, TimeSlot } from '../../types/clinic';

const QUICK_REASONS = [
  'Tham gia hội chẩn chuyên môn liên khoa đột xuất',
  'Lịch họp giao ban chuyên môn cấp bệnh viện',
  'Công tác chuyên môn / Đào tạo liên tục',
  'Điều chỉnh ca trực cá nhân ngoài giờ dự kiến',
];

function renderReqBadge(status: RescheduleRequestStatus) {
  switch (status) {
    case 'PENDING':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm font-bold">
          <span className="material-symbols-outlined text-[14px]">hourglass_top</span>
          PENDING • Chờ nhân viên liên hệ BN
        </span>
      );
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-label-sm font-bold">
          <span className="material-symbols-outlined text-[14px]">check_circle</span>
          COMPLETED • Đã hoàn tất
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-sm font-bold">
          <span className="material-symbols-outlined text-[14px]">cancel</span>
          REJECTED • Đã từ chối
        </span>
      );
  }
}

export const DoctorPortalSchedulePage: React.FC<{
  initialTab?: 'schedule' | 'requests';
}> = ({ initialTab = 'schedule' }) => {
  const {
    currentDoctor,
    specialties,
    rooms,
    slots,
    appointments,
    rescheduleRequests,
    proposeReschedule,
    showToast,
  } = useClinic();

  const [activeTab, setActiveTab] = useState<'schedule' | 'requests'>(initialTab);
  const [dateFilter, setDateFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'full' | 'paused'>('all');

  // Proposal Modal State
  const [proposeSlot, setProposeSlot] = useState<TimeSlot | null>(null);
  const [proposedDate, setProposedDate] = useState<string>(TOMORROW_DATE);
  const [proposedStart, setProposedStart] = useState<string>('10:15');
  const [reason, setReason] = useState<string>('');
  const [confirmStep, setConfirmStep] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');

  const specialty = specialties.find((s) => s.id === currentDoctor.specialtyId);
  const room = rooms.find((r) => r.id === currentDoctor.roomId);

  // Bác sĩ CHỈ được xem khung khám của chính mình
  const mySlots = useMemo(() => {
    return slots
      .filter((s) => s.doctorId === currentDoctor.id)
      .filter((s) => {
        if (dateFilter && s.date !== dateFilter) return false;
        if (statusFilter === 'open') {
          return s.status === 'OPEN' && !s.pendingRescheduleRequestId && s.bookedCount < s.capacity;
        }
        if (statusFilter === 'full') return s.bookedCount >= s.capacity;
        if (statusFilter === 'paused') return Boolean(s.pendingRescheduleRequestId);
        return true;
      })
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  }, [slots, currentDoctor.id, dateFilter, statusFilter]);

  const mySlotsByDate = useMemo(() => {
    const map = new Map<string, TimeSlot[]>();
    for (const slot of mySlots) {
      const list = map.get(slot.date) || [];
      list.push(slot);
      map.set(slot.date, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [mySlots]);

  // Bác sĩ CHỈ được xem yêu cầu đổi lịch của chính mình
  const myRequests = useMemo(() => {
    return rescheduleRequests
      .filter((r) => r.doctorId === currentDoctor.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [rescheduleRequests, currentDoctor.id]);

  const myStats = useMemo(() => {
    const allMySlots = slots.filter((s) => s.doctorId === currentDoctor.id);
    const totalBooked = allMySlots.reduce((acc, s) => acc + s.bookedCount, 0);
    const totalCapacity = allMySlots.reduce((acc, s) => acc + s.capacity, 0);
    const pendingReqs = myRequests.filter((r) => r.status === 'PENDING').length;
    return {
      slotCount: allMySlots.length,
      totalBooked,
      totalCapacity,
      pendingReqs,
    };
  }, [slots, currentDoctor.id, myRequests]);

  const proposedEnd = addMinutesToTime(proposedStart, 30);

  const liveProposalValidation = useMemo(() => {
    if (!proposeSlot) return { ok: true, error: '' };
    if (!proposedDate || !proposedStart) {
      return { ok: false, error: 'Vui lòng chọn ngày và giờ bắt đầu đề xuất.' };
    }
    if (isPastDateTime(proposedDate, proposedStart)) {
      return {
        ok: false,
        error: 'Không thể đề xuất chuyển sang thời điểm đã qua so với hiện tại.',
      };
    }
    if (proposedDate === proposeSlot.date && proposedStart === proposeSlot.startTime) {
      return { ok: false, error: 'Thời gian đề xuất mới phải khác khung hiện tại.' };
    }
    const overlap = findDoctorOverlapSlot(
      slots,
      currentDoctor.id,
      proposedDate,
      proposedStart,
      proposedEnd,
      proposeSlot.id
    );
    if (overlap) {
      return {
        ok: false,
        error: `Trùng giờ với khung khám ${overlap.startTime} - ${overlap.endTime} của bạn trong ngày ${proposedDate}.`,
      };
    }
    const bufferViolation = findDoctorBufferViolation(
      slots,
      currentDoctor.id,
      proposedDate,
      proposedStart,
      proposedEnd,
      DEFAULT_BUFFER_MINUTES,
      proposeSlot.id
    );
    if (bufferViolation) {
      return {
        ok: false,
        error: `Vi phạm thời gian đệm ${bufferViolation.requiredGap} phút với khung ${bufferViolation.slot.startTime} - ${bufferViolation.slot.endTime} (chỉ cách ${bufferViolation.actualGap} phút).`,
      };
    }
    return { ok: true, error: '' };
  }, [proposeSlot, proposedDate, proposedStart, proposedEnd, slots, currentDoctor.id]);

  const openProposeModal = (slot: TimeSlot) => {
    setProposeSlot(slot);
    setProposedDate(slot.date < TODAY_DATE ? TOMORROW_DATE : slot.date);
    setProposedStart(addMinutesToTime(slot.endTime, 15));
    setReason('');
    setConfirmStep(false);
    setFormError('');
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposeSlot) return;
    setFormError('');

    if (!liveProposalValidation.ok) {
      setFormError(liveProposalValidation.error);
      return;
    }
    if (!reason.trim()) {
      setFormError('Vui lòng nhập lý do đề xuất đổi lịch.');
      return;
    }

    if (!confirmStep) {
      setConfirmStep(true);
      return;
    }

    const res = await proposeReschedule({
      slotId: proposeSlot.id,
      proposedDate,
      proposedStartTime: proposedStart,
      reason,
    });

    if (!res.ok) {
      setFormError(res.error || 'Không thể gửi yêu cầu đổi lịch.');
      setConfirmStep(false);
      showToast(res.error || 'Không thể gửi yêu cầu đổi lịch.', 'error');
      return;
    }

    setProposeSlot(null);
    setActiveTab('requests');
  };

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Doctor Identity Banner */}
      <section className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div className="flex items-center gap-space-md">
          <Avatar
            src={currentDoctor.avatarUrl}
            name={currentDoctor.fullName}
            sizeClass="w-16 h-16"
            className="ring-4 ring-primary-fixed/60"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded bg-surface-container text-primary font-mono text-label-md font-bold">
                {currentDoctor.code}
              </span>
              <span className="font-label-sm uppercase tracking-wider text-emerald-700 font-bold inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px]">verified_user</span>
                Không gian làm việc riêng của Bác sĩ
              </span>
            </div>
            <h1 className="font-headline-md text-headline-md text-on-surface mt-1">
              {currentDoctor.fullName}
            </h1>
            <p className="font-body-sm text-on-surface-variant mt-0.5">
              {currentDoctor.title} • Chuyên khoa: <strong>{specialty?.name}</strong> • Phòng{' '}
              <strong className="text-primary">{room?.code}</strong>
            </p>
          </div>
        </div>

        {/* Doctor KPIs */}
        <div className="grid grid-cols-3 gap-space-sm shrink-0">
          <div className="px-4 py-2.5 rounded-xl bg-surface-container-low">
            <span className="font-label-sm text-on-surface-variant block">Khung khám của tôi</span>
            <span className="font-headline-sm text-primary font-bold tabular-nums">
              {myStats.slotCount}
            </span>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-surface-container-low">
            <span className="font-label-sm text-on-surface-variant block">Bệnh nhân đã đặt</span>
            <span className="font-headline-sm text-secondary font-bold tabular-nums">
              {myStats.totalBooked}/{myStats.totalCapacity}
            </span>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-tertiary-fixed/40">
            <span className="font-label-sm text-on-tertiary-fixed block">Đề xuất PENDING</span>
            <span className="font-headline-sm text-tertiary font-bold tabular-nums">
              {myStats.pendingReqs}
            </span>
          </div>
        </div>
      </section>

      {/* Policy Notice + Tab Switcher */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
        <div className="inline-flex p-1 rounded-xl bg-surface-container-low self-start">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`px-space-md py-2 rounded-lg font-label-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'schedule'
                ? 'bg-primary text-on-primary font-semibold shadow-2xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">calendar_month</span>
            <span>Lịch làm việc của tôi</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`px-space-md py-2 rounded-lg font-label-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'requests'
                ? 'bg-primary text-on-primary font-semibold shadow-2xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">published_with_changes</span>
            <span>Yêu cầu đổi lịch ({myRequests.length})</span>
          </button>
        </div>

        <div className="p-3 rounded-xl bg-primary-fixed/25 text-on-primary-fixed font-body-sm flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
            shield
          </span>
          <span>
            Khi đề xuất đổi lịch, lịch đã đặt của bệnh nhân được <strong>giữ nguyên</strong> và khung cũ sẽ <strong>tạm ngừng nhận mới</strong> để Nhân viên liên hệ xác nhận.
          </span>
        </div>
      </section>

      {activeTab === 'schedule' ? (
        <>
          {/* Filters */}
          <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm tabular-nums"
              />
              <button
                type="button"
                onClick={() => setDateFilter(TODAY_DATE)}
                className={`px-3 py-2 rounded-lg font-label-md font-semibold ${
                  dateFilter === TODAY_DATE
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant'
                }`}
              >
                Hôm nay ({TODAY_DATE})
              </button>
              <button
                type="button"
                onClick={() => setDateFilter(TOMORROW_DATE)}
                className={`px-3 py-2 rounded-lg font-label-md font-semibold ${
                  dateFilter === TOMORROW_DATE
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant'
                }`}
              >
                Ngày mai ({TOMORROW_DATE})
              </button>
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="px-3 py-2 rounded-lg bg-surface-container text-on-surface font-label-md font-semibold"
                >
                  Tất cả ngày
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'open', label: 'Còn chỗ' },
                  { id: 'full', label: 'ĐÃ ĐẦY (3/3)' },
                  { id: 'paused', label: 'Đang chờ đổi lịch' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-label-md font-semibold transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-secondary text-on-secondary'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </section>

          {/* Doctor Slots Grouped By Date */}
          {mySlotsByDate.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center shadow-sm flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[42px] text-outline">
                event_busy
              </span>
              <p className="font-title-md text-on-surface">
                Không có khung khám nào phù hợp bộ lọc
              </p>
              <p className="font-body-sm text-on-surface-variant">
                Hãy chọn &quot;Tất cả ngày&quot; hoặc liên hệ Nhân viên điều phối để mở thêm khung khám.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-space-lg">
              {mySlotsByDate.map(([dateStr, daySlots]) => {
                const bufferIntervals = getDoctorDayBufferIntervals(daySlots);
                return (
                  <section
                    key={dateStr}
                    className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-surface-container-low">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-primary">
                          calendar_today
                        </span>
                        <h2 className="font-title-lg text-on-surface font-bold tabular-nums">
                          Ngày {dateStr}
                        </h2>
                        {dateStr === TODAY_DATE && (
                          <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-label-sm font-bold">
                            Hôm nay
                          </span>
                        )}
                        {dateStr === TOMORROW_DATE && (
                          <span className="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm font-bold">
                            Ngày mai
                          </span>
                        )}
                      </div>
                      <span className="font-body-sm text-on-surface-variant tabular-nums">
                        {daySlots.length} khung khám • Thời lượng 30 phút/khung
                      </span>
                    </div>

                    <div className="flex flex-col gap-space-sm">
                      {daySlots.map((slot) => {
                        const slotAppointments = appointments.filter(
                          (a) =>
                            a.slotId === slot.id &&
                            (a.status === 'BOOKED' || a.status === 'ARRIVED')
                        );
                        const isPaused = Boolean(slot.pendingRescheduleRequestId);
                        const isFull = slot.bookedCount >= slot.capacity;
                        const remaining = Math.max(0, slot.capacity - slot.bookedCount);
                        const isPast = isPastDateTime(slot.date, slot.startTime);
                        const bufferAfter = bufferIntervals.find(
                          (b) => b.afterSlotId === slot.id
                        );
                        const pendingReq = isPaused
                          ? rescheduleRequests.find(
                              (r) => r.id === slot.pendingRescheduleRequestId
                            )
                          : null;

                        return (
                          <React.Fragment key={slot.id}>
                            <article
                              className={`rounded-xl p-space-md border flex flex-col lg:flex-row lg:items-center justify-between gap-space-md ${
                                isPaused
                                  ? 'bg-tertiary-fixed/20 border-tertiary-container/40'
                                  : isFull
                                    ? 'bg-surface-container-low/60 border-error-container'
                                    : 'bg-surface-container-low/50 border-surface-container-high'
                              }`}
                            >
                              <div className="flex flex-col gap-2 flex-1">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <span className="font-title-lg font-bold text-on-surface tabular-nums">
                                    {slot.startTime} - {slot.endTime}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-surface-container text-primary font-mono text-label-sm font-bold">
                                    {rooms.find((r) => r.id === slot.roomId)?.code}
                                  </span>
                                  {isPaused ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm font-bold">
                                      <span className="material-symbols-outlined text-[14px]">
                                        pause_circle
                                      </span>
                                      Tạm ngừng nhận mới ({pendingReq?.code || 'PENDING'})
                                    </span>
                                  ) : slot.status === 'CLOSED' ? (
                                    <span className="px-2.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant font-label-sm font-bold">
                                      ĐÃ ĐÓNG
                                    </span>
                                  ) : isFull ? (
                                    <span className="px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm font-bold">
                                      ĐÃ ĐẦY ({slot.bookedCount}/{slot.capacity})
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-label-sm font-bold tabular-nums">
                                      Còn nhận {remaining}/{slot.capacity} chỗ
                                    </span>
                                  )}
                                  {isPast && (
                                    <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-label-sm">
                                      Đã qua giờ
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-4 text-body-sm text-on-surface-variant tabular-nums">
                                  <span>
                                    Đã đặt: <strong className="text-on-surface">{slot.bookedCount}</strong>/{slot.capacity} người bệnh
                                  </span>
                                  <span>•</span>
                                  <span>Còn nhận: <strong>{remaining}</strong> chỗ</span>
                                </div>

                                {slotAppointments.length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-2">
                                    {slotAppointments.map((apt) => (
                                      <div
                                        key={apt.id}
                                        className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-body-sm flex items-center gap-2"
                                      >
                                        <span className="font-mono font-bold text-primary text-xs">
                                          {apt.code}
                                        </span>
                                        <span className="font-medium text-on-surface">
                                          {apt.patientName}
                                        </span>
                                        <span className="text-xs text-on-surface-variant">
                                          ({apt.status})
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {isPaused ? (
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('requests')}
                                    className="px-3.5 py-2 rounded-lg bg-tertiary-container text-on-tertiary font-label-md font-semibold flex items-center gap-1.5"
                                  >
                                    <span className="material-symbols-outlined text-[18px]">
                                      visibility
                                    </span>
                                    <span>Xem tiến độ xử lý</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isPast}
                                    onClick={() => openProposeModal(slot)}
                                    className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-md font-semibold flex items-center gap-1.5 shadow-2xs disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                                  >
                                    <span className="material-symbols-outlined text-[18px]">
                                      edit_calendar
                                    </span>
                                    <span>Đề xuất đổi lịch</span>
                                  </button>
                                )}
                              </div>
                            </article>

                            {bufferAfter && (
                              <div className="mx-4 px-3 py-1 rounded-md bg-surface-container/60 text-on-surface-variant font-label-sm flex items-center gap-1.5 tabular-nums">
                                <span className="material-symbols-outlined text-[14px] text-outline">
                                  hourglass_empty
                                </span>
                                <span>
                                  Thời gian đệm {bufferAfter.minutes} phút ({bufferAfter.startTime} - {bufferAfter.endTime}) • Không nhận đặt lịch
                                </span>
                              </div>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Tab 2: My Reschedule Requests & Handling History */
        <section className="flex flex-col gap-space-md">
          {myRequests.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center shadow-sm flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[42px] text-outline">
                published_with_changes
              </span>
              <p className="font-title-md text-on-surface">
                Bạn chưa có đề xuất thay đổi lịch khám nào
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('schedule')}
                className="mt-1 px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md font-semibold"
              >
                Quay lại lịch làm việc
              </button>
            </div>
          ) : (
            myRequests.map((req) => (
              <article
                key={req.id}
                className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm border border-surface-container flex flex-col gap-space-md"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-surface-container-low">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded bg-surface-container text-primary font-mono font-bold text-label-md">
                      {req.code}
                    </span>
                    <span className="font-body-sm text-on-surface-variant tabular-nums">
                      Gửi lúc {req.createdAt}
                    </span>
                  </div>
                  {renderReqBadge(req.status)}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                  <div className="p-3.5 rounded-xl bg-surface-container-low">
                    <span className="font-label-sm text-on-surface-variant uppercase block">
                      Khung hiện tại (Khung cũ)
                    </span>
                    <p className="font-title-md font-bold text-on-surface tabular-nums mt-1">
                      {req.oldStartTime} - {req.oldEndTime} • Ngày {req.oldDate}
                    </p>
                    <p className="font-body-sm text-on-surface-variant mt-0.5">
                      Phòng {rooms.find((r) => r.id === req.roomId)?.code} •{' '}
                      {req.affectedPatients.length} bệnh nhân bị ảnh hưởng
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-primary-fixed/25 border border-primary/20">
                    <span className="font-label-sm text-primary uppercase font-bold block">
                      Thời gian đề xuất mới
                    </span>
                    <p className="font-title-md font-bold text-primary tabular-nums mt-1">
                      {req.proposedStartTime} - {req.proposedEndTime} • Ngày {req.proposedDate}
                    </p>
                    <p className="font-body-sm text-on-surface mt-0.5">
                      Lý do: {req.reason}
                    </p>
                  </div>
                </div>

                {req.status === 'REJECTED' && req.rejectionReason && (
                  <div className="p-3 rounded-lg bg-error-container text-on-error-container font-body-sm flex items-start gap-2">
                    <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                      info
                    </span>
                    <span>
                      <strong>Lý do nhân viên từ chối:</strong> {req.rejectionReason}
                    </span>
                  </div>
                )}

                {req.affectedPatients.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="font-label-md font-semibold text-on-surface">
                      Tiến độ xử lý bệnh nhân bị ảnh hưởng ({req.affectedPatients.filter((p) => p.contactStatus !== 'NOT_CONTACTED').length}/{req.affectedPatients.length}):
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {req.affectedPatients.map((p) => (
                        <div
                          key={p.appointmentId}
                          className="p-2.5 rounded-lg bg-surface-container-low flex items-center justify-between gap-2 text-body-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-on-surface truncate">
                              {p.appointmentCode} • {p.patientName}
                            </p>
                            <p className="text-xs text-on-surface-variant truncate">
                              {p.resolvedSlotSummary || 'Đang chờ nhân viên liên hệ'}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold shrink-0 ${
                              p.contactStatus === 'NOT_CONTACTED'
                                ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                                : p.contactStatus === 'CANCEL_REQUESTED'
                                  ? 'bg-error-container text-on-error-container'
                                  : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {p.contactStatus === 'NOT_CONTACTED'
                              ? 'Chờ liên hệ'
                              : p.contactStatus === 'AGREED_MOVE'
                                ? 'Đã chuyển mới'
                                : p.contactStatus === 'DECLINED_OTHER_SLOT'
                                  ? 'Chọn khung khác'
                                  : 'Đã hủy theo YC'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-surface-container-low">
                  <span className="font-label-sm uppercase text-on-surface-variant font-semibold block mb-2">
                    Lịch sử xử lý yêu cầu
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {req.history.map((h) => (
                      <div key={h.id} className="text-body-sm flex items-start gap-2">
                        <span className="font-mono text-xs text-outline tabular-nums shrink-0 mt-0.5">
                          {h.timestamp}
                        </span>
                        <div>
                          <strong className="text-on-surface">{h.action}</strong>{' '}
                          <span className="text-on-surface-variant">({h.actorName}):</span>{' '}
                          <span className="text-on-surface-variant">{h.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* Proposal Modal */}
      {proposeSlot && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-space-md">
          <form
            onSubmit={handleSubmitProposal}
            className="bg-surface-container-lowest rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col"
          >
            <div className="px-space-lg py-space-md bg-surface-container-low flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">edit_calendar</span>
                <h3 className="font-title-lg font-bold text-on-surface">
                  Đề xuất thay đổi lịch khám
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProposeSlot(null)}
                className="p-1 rounded-full hover:bg-surface-container text-on-surface-variant"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-space-lg flex flex-col gap-space-md max-h-[75vh] overflow-y-auto">
              {/* Current Slot Readonly Summary */}
              <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/30">
                <span className="font-label-sm uppercase text-on-surface-variant font-bold block">
                  1. Khung khám hiện tại
                </span>
                <p className="font-title-md font-bold text-on-surface tabular-nums mt-1">
                  {proposeSlot.startTime} - {proposeSlot.endTime} • Ngày {proposeSlot.date}
                </p>
                <p className="font-body-sm text-on-surface-variant mt-0.5">
                  Phòng {rooms.find((r) => r.id === proposeSlot.roomId)?.code} • Đang có{' '}
                  <strong className="text-primary">{proposeSlot.bookedCount}</strong>/{proposeSlot.capacity} bệnh nhân đặt lịch.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-tertiary-fixed/40 text-on-tertiary-fixed text-body-sm flex items-start gap-2">
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                  info
                </span>
                <span>
                  Hệ thống <strong>không tự động dời lịch</strong> của bệnh nhân. Khi bạn gửi yêu cầu (PENDING), khung cũ sẽ tạm ngừng nhận khách mới để Nhân viên liên hệ từng bệnh nhân.
                </span>
              </div>

              {/* Proposed Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-sm">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md font-semibold text-on-surface">
                    2. Ngày đề xuất *
                  </label>
                  <input
                    type="date"
                    min={TODAY_DATE}
                    disabled={confirmStep}
                    value={proposedDate}
                    onChange={(e) => {
                      setProposedDate(e.target.value);
                      setFormError('');
                    }}
                    className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface tabular-nums disabled:opacity-60"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-md font-semibold text-on-surface">
                    Giờ bắt đầu *
                  </label>
                  <input
                    type="time"
                    disabled={confirmStep}
                    value={proposedStart}
                    onChange={(e) => {
                      setProposedStart(e.target.value);
                      setFormError('');
                    }}
                    className="h-10 px-3 rounded-lg bg-surface-container-low text-on-surface tabular-nums disabled:opacity-60"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-md font-semibold text-on-surface">
                    Kết thúc (+30p)
                  </label>
                  <input
                    type="time"
                    readOnly
                    value={proposedEnd}
                    className="h-10 px-3 rounded-lg bg-surface-container text-on-surface-variant tabular-nums cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Live Conflict / Buffer Validation */}
              {!liveProposalValidation.ok && (
                <div className="p-3 rounded-lg bg-error-container text-on-error-container text-body-sm font-medium flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                    crisis_alert
                  </span>
                  <span>{liveProposalValidation.error}</span>
                </div>
              )}

              {/* Reason */}
              <div className="flex flex-col gap-1.5">
                <label className="font-label-md font-semibold text-on-surface">
                  3. Lý do đề xuất thay đổi *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={confirmStep}
                      onClick={() => setReason(r)}
                      className="px-2.5 py-1 rounded-md bg-surface-container-low hover:bg-surface-container text-xs text-on-surface-variant font-medium transition-colors disabled:opacity-50"
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  disabled={confirmStep}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Nhập lý do cụ thể để Nhân viên thông tin lại với người bệnh..."
                  className="p-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
                />
              </div>

              {formError && (
                <div className="p-3 rounded-lg bg-error-container text-on-error-container text-body-sm font-medium flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{formError}</span>
                </div>
              )}

              {confirmStep && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-body-sm flex items-start gap-2">
                  <span className="material-symbols-outlined text-[20px] text-emerald-700 shrink-0 mt-0.5">
                    verified
                  </span>
                  <div>
                    <p className="font-bold">Xác nhận gửi đề xuất đổi lịch?</p>
                    <p className="mt-0.5">
                      Khung <strong>{proposeSlot.startTime}-{proposeSlot.endTime} ({proposeSlot.date})</strong> sẽ tạm ngừng nhận mới và chuyển sang <strong>{proposedStart}-{proposedEnd} ({proposedDate})</strong> khi Nhân viên hoàn tất liên hệ {proposeSlot.bookedCount} bệnh nhân.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="px-space-lg py-space-md bg-surface-container-low/50 border-t border-surface-container flex items-center justify-end gap-2">
              {confirmStep ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmStep(false)}
                    className="px-4 py-2 rounded-lg bg-surface-container text-on-surface font-label-lg"
                  >
                    Sửa lại
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-label-lg font-semibold flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[18px]">send</span>
                    <span>Xác nhận gửi yêu cầu (PENDING)</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setProposeSlot(null)}
                    className="px-4 py-2 rounded-lg bg-surface-container text-on-surface font-label-lg"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={!liveProposalValidation.ok}
                    className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg font-semibold disabled:opacity-50"
                  >
                    Tiếp tục xác nhận
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
