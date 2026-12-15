import React, { useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { useClinic } from '../../context/ClinicContext';

/** Trang xem hoac cap nhat ho so nguoi dung. */
export const ProfilePage: React.FC = () => {
  const {
    activeRole,
    currentPatient,
    currentStaff,
    currentDoctor,
    currentDoctorAccount,
    specialties,
    rooms,
    updatePatientProfile,
    navigate,
  } = useClinic();

  const [fullName, setFullName] = useState(currentPatient.fullName);
  const [birthYear, setBirthYear] = useState(String(currentPatient.birthYear));
  const [phone, setPhone] = useState(currentPatient.phone);
  const [email, setEmail] = useState(currentPatient.email);
  const [errorMsg, setErrorMsg] = useState('');

  if (activeRole === 'DOCTOR') {
    const specialty = specialties.find((s) => s.id === currentDoctor.specialtyId);
    const room = rooms.find((r) => r.id === currentDoctor.roomId);

    return (
      <div className="flex flex-col gap-space-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
          <div>
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-primary font-semibold">
              Thông tin tài khoản bác sĩ
            </span>
            <h1 className="font-headline-md text-headline-md text-on-surface mt-0.5">
              Hồ sơ tài khoản &amp; Phân công chuyên môn
            </h1>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-surface-container-lowest shadow-2xs flex items-center gap-2 self-start sm:self-auto">
            <span className="material-symbols-outlined text-[18px] text-primary">stethoscope</span>
            <span className="font-body-sm text-on-surface-variant">Mã bác sĩ:</span>
            <span className="font-mono font-bold text-primary">{currentDoctor.code}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          <div className="lg:col-span-8 flex flex-col gap-space-lg">
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex items-center gap-space-md">
              <Avatar
                src={currentDoctor.avatarUrl}
                name={currentDoctor.fullName}
                sizeClass="w-16 h-16"
                className="ring-4 ring-primary-fixed/60"
              />
              <div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">
                  {currentDoctor.fullName}
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  {currentDoctor.title} •{' '}
                  <span className="font-mono font-semibold text-primary">
                    {currentDoctor.code}
                  </span>
                </p>
              </div>
            </div>

            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="pb-space-sm border-b border-surface-container-low">
                <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                  Thông tin tài khoản &amp; Chuyên môn
                </h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  Thông tin định danh được đồng bộ từ hệ thống quản trị nhân sự phòng khám.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
                <div className="p-3.5 rounded-lg bg-surface-container-low">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    Tên đăng nhập
                  </span>
                  <span className="font-mono font-semibold text-on-surface mt-1 block">
                    {currentDoctorAccount.username}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-surface-container-low">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    Chuyên khoa phụ trách
                  </span>
                  <span className="font-body-md font-semibold text-on-surface mt-1 block">
                    {specialty ? `${specialty.name} (${specialty.code})` : '—'}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-surface-container-low">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    Phòng khám cố định
                  </span>
                  <span className="font-body-md font-semibold text-on-surface mt-1 block">
                    {room ? `${room.code} • ${room.name}` : '—'}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-surface-container-low">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    Kinh nghiệm lâm sàng
                  </span>
                  <span className="font-body-md font-semibold text-on-surface mt-1 block">
                    {currentDoctor.experience}
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-space-sm border-t border-surface-container-low">
                <button
                  type="button"
                  onClick={() => navigate('doctor-schedule')}
                  className="px-space-lg py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[18px]">calendar_month</span>
                  <span>Về lịch làm việc của tôi</span>
                </button>
              </div>
            </div>
          </div>

          <aside className="lg:col-span-4 flex flex-col gap-space-lg">
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">security</span>
                <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                  Tài khoản &amp; Phân quyền
                </h3>
              </div>
              <div className="flex flex-col gap-2.5 text-body-sm">
                <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                  <span className="text-on-surface-variant">Vai trò hệ thống</span>
                  <span className="font-bold text-primary">Bác sĩ</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                  <span className="text-on-surface-variant">Trạng thái công tác</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-xs">
                    {currentDoctor.status === 'ACTIVE' ? 'ĐANG HOẠT ĐỘNG' : 'TẠM NGỪNG'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                  <span className="text-on-surface-variant">Đề xuất đổi lịch</span>
                  <button
                    type="button"
                    onClick={() => navigate('doctor-requests')}
                    className="font-semibold text-primary hover:underline"
                  >
                    Xem danh sách
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  if (activeRole === 'STAFF') {
    return (
      <div className="flex flex-col gap-space-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
          <div>
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-primary font-semibold">
              Thông tin tài khoản nhân viên
            </span>
            <h1 className="font-headline-md text-headline-md text-on-surface mt-0.5">
              Hồ sơ tài khoản &amp; Bộ phận công tác
            </h1>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-surface-container-lowest shadow-2xs flex items-center gap-2 self-start sm:self-auto">
            <span className="material-symbols-outlined text-[18px] text-primary">badge</span>
            <span className="font-body-sm text-on-surface-variant">Mã nhân viên:</span>
            <span className="font-mono font-bold text-primary">{currentStaff.staffCode}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          <div className="lg:col-span-8 flex flex-col gap-space-lg">
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex items-center gap-space-md">
              <Avatar
                src={currentStaff.avatarUrl}
                name={currentStaff.fullName}
                sizeClass="w-16 h-16"
                className="ring-4 ring-primary-fixed/60"
              />
              <div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">
                  {currentStaff.fullName}
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  {currentStaff.roleTitle} •{' '}
                  <span className="font-mono font-semibold text-primary">
                    {currentStaff.staffCode}
                  </span>
                </p>
              </div>
            </div>

            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="pb-space-sm border-b border-surface-container-low">
                <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                  Thông tin tài khoản điều phối
                </h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  Tài khoản vận hành bàn tiếp nhận, điều phối lịch hẹn và quản lý phòng khám.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
                <div className="p-3.5 rounded-lg bg-surface-container-low">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    Tên đăng nhập
                  </span>
                  <span className="font-mono font-semibold text-on-surface mt-1 block">
                    {currentStaff.username}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-surface-container-low">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    Mã nhân viên
                  </span>
                  <span className="font-mono font-semibold text-on-surface mt-1 block">
                    {currentStaff.staffCode}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-surface-container-low">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    Chức danh
                  </span>
                  <span className="font-body-md font-semibold text-on-surface mt-1 block">
                    {currentStaff.roleTitle}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-surface-container-low">
                  <span className="font-label-sm text-label-sm text-on-surface-variant block">
                    Bộ phận làm việc
                  </span>
                  <span className="font-body-md font-semibold text-on-surface mt-1 block">
                    {currentStaff.department}
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-space-sm border-t border-surface-container-low">
                <button
                  type="button"
                  onClick={() => navigate('reception')}
                  className="px-space-lg py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[18px]">check_circle</span>
                  <span>Về bàn Tiếp nhận người bệnh</span>
                </button>
              </div>
            </div>
          </div>

          <aside className="lg:col-span-4 flex flex-col gap-space-lg">
            <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">security</span>
                <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                  Tài khoản &amp; Phân quyền
                </h3>
              </div>
              <div className="flex flex-col gap-2.5 text-body-sm">
                <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                  <span className="text-on-surface-variant">Vai trò hệ thống</span>
                  <span className="font-bold text-primary">Nhân viên điều phối</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                  <span className="text-on-surface-variant">Trạng thái tài khoản</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-xs">
                    ĐANG HOẠT ĐỘNG
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                  <span className="text-on-surface-variant">Thống kê phòng khám</span>
                  <button
                    type="button"
                    onClick={() => navigate('statistics')}
                    className="font-semibold text-primary hover:underline"
                  >
                    Xem báo cáo
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  const handleReset = () => {
    setFullName(currentPatient.fullName);
    setBirthYear(String(currentPatient.birthYear));
    setPhone(currentPatient.phone);
    setEmail(currentPatient.email);
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const year = parseInt(birthYear, 10);
    if (Number.isNaN(year)) {
      setErrorMsg('Năm sinh phải là số hợp lệ.');
      return;
    }
    const res = await updatePatientProfile({
      fullName,
      birthYear: year,
      phone,
      email,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'Cập nhật hồ sơ thất bại.');
    }
  };

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
        <div>
          <span className="font-label-sm text-label-sm uppercase tracking-wider text-primary font-semibold">
            Trung tâm tài khoản người bệnh
          </span>
          <h1 className="font-headline-md text-headline-md text-on-surface mt-0.5">
            Hồ sơ cá nhân &amp; Thông tin liên hệ
          </h1>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-surface-container-lowest shadow-2xs flex items-center gap-2 self-start sm:self-auto">
          <span className="material-symbols-outlined text-[18px] text-primary">badge</span>
          <span className="font-body-sm text-on-surface-variant">Mã người bệnh:</span>
          <span className="font-mono font-bold text-primary">
            {currentPatient.patientCode}
          </span>
        </div>
      </div>

      {/* 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
        {/* Left 8 Cols: Identity + Form */}
        <div className="lg:col-span-8 flex flex-col gap-space-lg">
          <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex items-center gap-space-md">
            <Avatar
              src={currentPatient.avatarUrl}
              name={currentPatient.fullName}
              sizeClass="w-16 h-16"
              className="ring-4 ring-primary-fixed/60"
            />
            <div>
              <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold">
                {currentPatient.fullName}
              </h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                Tên đăng nhập: <strong className="text-on-surface">{currentPatient.username}</strong> •{' '}
                <span className="font-mono font-semibold text-primary">
                  {currentPatient.patientCode}
                </span>
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md"
          >
            <div className="pb-space-sm border-b border-surface-container-low">
              <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                Cập nhật thông tin định danh
              </h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                Thông tin này được dùng tự động khi bạn đặt lịch khám tại MedCare.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-label-md text-label-md font-semibold text-on-surface">
                1. Tên đăng nhập
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                  person
                </span>
                <input
                  type="text"
                  readOnly
                  value={currentPatient.username}
                  className="w-full h-11 pl-11 pr-3.5 rounded-lg bg-surface-container text-on-surface-variant font-mono font-medium cursor-not-allowed focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
              <div className="flex flex-col gap-1.5">
                <label className="font-label-md text-label-md font-semibold text-on-surface">
                  2. Họ và tên <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                    badge
                  </span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-11 pl-11 pr-3.5 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-label-md text-label-md font-semibold text-on-surface">
                  3. Năm sinh <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                    calendar_today
                  </span>
                  <input
                    type="number"
                    min={1900}
                    max={2025}
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    className="w-full h-11 pl-11 pr-3.5 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
              <div className="flex flex-col gap-1.5">
                <label className="font-label-md text-label-md font-semibold text-on-surface">
                  4. Số điện thoại <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                    call
                  </span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10 chữ số (VD: 0912345678)"
                    className="w-full h-11 pl-11 pr-3.5 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-label-md text-label-md font-semibold text-on-surface">
                  5. Địa chỉ Email <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                    mail
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 pl-11 pr-3.5 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-body-sm font-medium flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">error</span>
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-space-sm pt-space-sm border-t border-surface-container-low">
              <button
                type="button"
                onClick={handleReset}
                className="px-space-md py-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container-high text-on-surface font-label-lg transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="px-space-lg py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-label-lg font-semibold shadow-sm transition-colors flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px]">save</span>
                <span>Lưu thay đổi hồ sơ</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right 4 Cols: Security & Support */}
        <aside className="lg:col-span-4 flex flex-col gap-space-lg">
          <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">security</span>
              <h3 className="font-title-lg text-title-lg text-on-surface font-bold">
                Tài khoản &amp; Bảo mật
              </h3>
            </div>
            <div className="flex flex-col gap-2.5 text-body-sm">
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                <span className="text-on-surface-variant">Vai trò hệ thống</span>
                <span className="font-bold text-primary">Bệnh nhân</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                <span className="text-on-surface-variant">Trạng thái hồ sơ</span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-xs">
                  ĐÃ XÁC THỰC
                </span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
                <span className="text-on-surface-variant">Đặt lịch nhanh</span>
                <button
                  type="button"
                  onClick={() => navigate('booking')}
                  className="font-semibold text-primary hover:underline"
                >
                  Tới trang đặt lịch
                </button>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-secondary to-secondary-container text-on-secondary rounded-xl p-space-lg shadow-sm flex flex-col gap-space-sm">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[24px]">support_agent</span>
              <h3 className="font-title-lg text-title-lg font-bold text-white">
                Hỗ trợ kỹ thuật
              </h3>
            </div>
            <p className="font-body-sm text-body-sm text-secondary-fixed">
              Cần hỗ trợ điều chỉnh thông tin định danh hoặc tra cứu hồ sơ khám? Liên hệ bộ phận chăm sóc khách hàng:
            </p>
            <div className="pt-2 flex items-center justify-between border-t border-white/20">
              <span className="font-title-lg font-bold text-white tabular-nums">
                1900 8866
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-xs font-semibold">
                24/7
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
