import React, { useState } from 'react';
import { useClinic } from '../context/ClinicContext';
import { UserRole } from '../types/clinic';

export const AuthPage: React.FC = () => {
  const { login, registerPatient } = useClinic();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<UserRole>('PATIENT');
  const [username, setUsername] = useState('leminhtuan92');
  const [password, setPassword] = useState('123456');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regBirthYear, setRegBirthYear] = useState('1995');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  const handleRoleChange = (nextRole: UserRole, presetUsername?: string) => {
    setRole(nextRole);
    setErrorMsg('');
    if (nextRole === 'PATIENT') {
      setUsername(presetUsername || 'leminhtuan92');
      setPassword('123456');
    } else if (nextRole === 'DOCTOR') {
      setUsername(presetUsername || 'bs.nguyenvanan');
      setPassword('123456');
    } else {
      setUsername(presetUsername || 'letan.linh');
      setPassword('123456');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await login(role, username, password);
    if (!res.ok) {
      setErrorMsg(res.error || 'Đăng nhập thất bại.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const year = parseInt(regBirthYear, 10);
    if (!regName.trim() || !regPhone.trim() || !regEmail.trim() || !regUsername.trim()) {
      setErrorMsg('Vui lòng điền đầy đủ thông tin bắt buộc.');
      return;
    }
    if (Number.isNaN(year) || year < 1900 || year > 2025) {
      setErrorMsg('Năm sinh không hợp lệ (1900 – 2025).');
      return;
    }
    if (!/^0\d{9}$/.test(regPhone.replace(/\s+/g, ''))) {
      setErrorMsg('Số điện thoại phải gồm 10 chữ số (ví dụ: 0912345678).');
      return;
    }
    if (regPassword.length < 4) {
      setErrorMsg('Mật khẩu cần ít nhất 4 ký tự.');
      return;
    }
    if (regPassword !== regConfirm) {
      setErrorMsg('Mật khẩu xác nhận không trùng khớp.');
      return;
    }
    const res = await registerPatient({
      fullName: regName,
      birthYear: year,
      phone: regPhone.replace(/\s+/g, ''),
      email: regEmail,
      username: regUsername,
      password: regPassword,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'Đăng ký không thành công.');
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-space-md lg:p-space-xl">
      <div className="w-full max-w-6xl bg-surface-container-lowest rounded-2xl shadow-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[680px]">
        {/* Left Clinical Brand Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-primary to-primary-container text-on-primary p-space-lg lg:p-space-xl flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-primary-fixed/15 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col gap-space-lg">
            <div className="flex items-center gap-space-sm">
              <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px] text-white">
                  local_hospital
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline-sm text-headline-sm text-white font-bold tracking-tight">
                  MedCare
                </span>
                <span className="font-label-sm text-label-sm text-primary-fixed">
                  Hệ thống Y tế Thông minh
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-space-sm pt-space-sm">
              <h1 className="font-headline-lg text-headline-lg text-white leading-tight">
                Chăm sóc sức khỏe chủ động, kết nối tức thì.
              </h1>
              <p className="font-body-md text-body-md text-primary-fixed/90 leading-relaxed">
                Cổng đặt lịch khám 30 phút chuẩn hóa và điều phối phòng khám — đồng bộ minh bạch giữa Người bệnh, Bác sĩ và Nhân viên điều phối.
              </p>
            </div>

            <div className="flex flex-col gap-space-md pt-space-sm">
              <div className="flex items-start gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">calendar_month</span>
                </div>
                <div>
                  <p className="font-label-lg text-label-lg font-semibold text-white">
                    Khung khám 30 phút • Tối đa 3 người bệnh
                  </p>
                  <p className="font-body-sm text-body-sm text-primary-fixed/80">
                    Tự động kiểm soát giờ đệm 15 phút và cập nhật chỗ trống theo thời gian thực.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">stethoscope</span>
                </div>
                <div>
                  <p className="font-label-lg text-label-lg font-semibold text-white">
                    Bác sĩ chủ động đề xuất đổi lịch
                  </p>
                  <p className="font-body-sm text-body-sm text-primary-fixed/80">
                    Tạm ngừng nhận lịch mới ở khung cũ, không tự ý đổi giờ của người bệnh.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">support_agent</span>
                </div>
                <div>
                  <p className="font-label-lg text-label-lg font-semibold text-white">
                    Nhân viên liên hệ &amp; xử lý từng bệnh nhân
                  </p>
                  <p className="font-body-sm text-body-sm text-primary-fixed/80">
                    Chỉ chuyển hoặc hủy khi bệnh nhân xác nhận, lưu vết lịch sử đầy đủ.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">verified_user</span>
                </div>
                <div>
                  <p className="font-label-lg text-label-lg font-semibold text-white">
                    Phân quyền 3 vai trò độc lập
                  </p>
                  <p className="font-body-sm text-body-sm text-primary-fixed/80">
                    Tách biệt Người bệnh (PATIENT), Bác sĩ (DOCTOR) và Nhân viên (STAFF).
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-space-lg pt-space-md border-t border-white/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-primary-fixed">
                support_agent
              </span>
              <span className="font-body-sm text-body-sm text-primary-fixed">
                Tổng đài hỗ trợ y tế 24/7
              </span>
            </div>
            <span className="font-title-md text-title-md font-bold text-white tabular-nums">
              1900 6868
            </span>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="lg:col-span-7 p-space-lg lg:p-space-xl flex flex-col justify-center">
          {/* Mode Tabs */}
          <div className="flex items-center gap-2 p-1 rounded-xl bg-surface-container-low mb-space-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`flex-1 py-2.5 px-4 rounded-lg font-label-lg text-label-lg transition-all ${
                mode === 'login'
                  ? 'bg-surface-container-lowest text-primary font-bold shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`flex-1 py-2.5 px-4 rounded-lg font-label-lg text-label-lg transition-all ${
                mode === 'register'
                  ? 'bg-surface-container-lowest text-primary font-bold shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Đăng ký tài khoản mới
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-space-md">
              <div>
                <h2 className="font-headline-md text-headline-md text-on-surface">
                  Đăng nhập hệ thống MedCare
                </h2>
                <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                  Chọn vai trò sử dụng để truy cập đúng phân hệ chức năng của bạn.
                </p>
              </div>

              {/* 3-Role Segmented Control */}
              <div className="flex flex-col gap-1.5">
                <label className="font-label-md text-label-md font-semibold text-on-surface">
                  Vai trò truy cập (Phân quyền)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-sm">
                  <button
                    type="button"
                    onClick={() => handleRoleChange('PATIENT')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                      role === 'PATIENT'
                        ? 'bg-primary-fixed/30 border-primary text-primary ring-1 ring-primary'
                        : 'bg-surface-container-low border-transparent text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[22px] shrink-0">
                      personal_injury
                    </span>
                    <div className="min-w-0">
                      <p className="font-label-lg text-label-lg font-bold truncate">
                        Người bệnh
                      </p>
                      <p className="font-label-sm text-label-sm opacity-80">PATIENT</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRoleChange('DOCTOR')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                      role === 'DOCTOR'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-800 ring-1 ring-emerald-600'
                        : 'bg-surface-container-low border-transparent text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[22px] shrink-0">
                      stethoscope
                    </span>
                    <div className="min-w-0">
                      <p className="font-label-lg text-label-lg font-bold truncate">
                        Bác sĩ
                      </p>
                      <p className="font-label-sm text-label-sm opacity-80">DOCTOR</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRoleChange('STAFF')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                      role === 'STAFF'
                        ? 'bg-secondary-fixed/40 border-secondary text-secondary ring-1 ring-secondary'
                        : 'bg-surface-container-low border-transparent text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[22px] shrink-0">
                      admin_panel_settings
                    </span>
                    <div className="min-w-0">
                      <p className="font-label-lg text-label-lg font-bold truncate">
                        Nhân viên
                      </p>
                      <p className="font-label-sm text-label-sm opacity-80">STAFF</p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-label-md text-label-md font-semibold text-on-surface">
                  Tên đăng nhập
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline">
                    person
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={
                      role === 'PATIENT'
                        ? 'Ví dụ: leminhtuan92'
                        : role === 'DOCTOR'
                          ? 'Ví dụ: bs.nguyenvanan hoặc bs.lananh'
                          : 'Ví dụ: letan.linh'
                    }
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="font-label-md text-label-md font-semibold text-on-surface">
                  Mật khẩu
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline">
                    lock
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu..."
                    className="w-full h-11 pl-10 pr-11 rounded-xl bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
                    aria-label="Hiện hoặc ẩn mật khẩu"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer text-body-sm text-on-surface-variant">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 accent-primary rounded"
                  />
                  <span>Ghi nhớ đăng nhập</span>
                </label>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-label-sm text-on-surface-variant">Điền nhanh:</span>
                  <button
                    type="button"
                    onClick={() => handleRoleChange('PATIENT', 'leminhtuan92')}
                    className="font-label-sm font-semibold text-primary hover:underline"
                  >
                    leminhtuan92
                  </button>
                  <span className="text-outline-variant">·</span>
                  <button
                    type="button"
                    onClick={() => handleRoleChange('DOCTOR', 'bs.nguyenvanan')}
                    className="font-label-sm font-semibold text-emerald-700 hover:underline"
                  >
                    bs.nguyenvanan
                  </button>
                  <span className="text-outline-variant">·</span>
                  <button
                    type="button"
                    onClick={() => handleRoleChange('DOCTOR', 'bs.lananh')}
                    className="font-label-sm font-semibold text-emerald-700 hover:underline"
                  >
                    bs.lananh
                  </button>
                  <span className="text-outline-variant">·</span>
                  <button
                    type="button"
                    onClick={() => handleRoleChange('STAFF', 'letan.linh')}
                    className="font-label-sm font-semibold text-secondary hover:underline"
                  >
                    letan.linh
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-error-container text-on-error-container text-body-sm font-medium flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                className={`w-full h-12 rounded-xl font-label-lg text-label-lg font-bold shadow-md transition-all flex items-center justify-center gap-2 ${
                  role === 'PATIENT'
                    ? 'bg-primary hover:bg-primary-container text-on-primary'
                    : role === 'DOCTOR'
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      : 'bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">login</span>
                <span>
                  {role === 'PATIENT'
                    ? 'Đăng nhập Phân hệ Người bệnh'
                    : role === 'DOCTOR'
                      ? 'Đăng nhập Cổng Bác sĩ'
                      : 'Đăng nhập Phân hệ Nhân viên'}
                </span>
              </button>

              <div className="p-3.5 rounded-xl bg-surface-container-low flex items-start gap-2.5 text-body-sm text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
                  info
                </span>
                <div>
                  {role === 'PATIENT' ? (
                    <span>
                      Tài khoản mẫu Người bệnh: <strong className="text-on-surface">leminhtuan92</strong>{' '}
                      (Lê Minh Tuấn — Mã BN-10029). Đặt lịch 30 phút, theo dõi, đổi/hủy lịch và cập nhật hồ sơ.
                    </span>
                  ) : role === 'DOCTOR' ? (
                    <span>
                      Tài khoản mẫu Bác sĩ: <strong className="text-on-surface">bs.nguyenvanan</strong> (BS. CKII Nguyễn Văn An) hoặc{' '}
                      <strong className="text-on-surface">bs.lananh</strong> (BS. CKII Nguyễn Thị Lan Anh). Chỉ xem lịch của mình &amp; đề xuất đổi lịch.
                    </span>
                  ) : (
                    <span>
                      Tài khoản mẫu Nhân viên: <strong className="text-on-surface">letan.linh</strong>{' '}
                      (Nguyễn Ngọc Linh) hoặc <strong className="text-on-surface">dieuphoi.minh</strong>. Quản lý Check-in, Yêu cầu đổi lịch BS, Khung khám &amp; Chuyên khoa.
                    </span>
                  )}
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-space-sm">
              <div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">
                  Tạo tài khoản Người bệnh mới
                </h2>
                <div className="mt-2 p-2.5 rounded-lg bg-primary-fixed/30 text-on-primary-fixed text-body-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">
                    verified
                  </span>
                  <span>
                    Đăng ký trực tuyến chỉ áp dụng cho vai trò <strong>Người bệnh (PATIENT)</strong>.
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm mt-1">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md font-semibold text-on-surface">
                    Họ và tên <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                      badge
                    </span>
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Nguyễn Văn Minh"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md font-semibold text-on-surface">
                    Năm sinh <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                      calendar_today
                    </span>
                    <input
                      type="number"
                      min={1900}
                      max={2025}
                      value={regBirthYear}
                      onChange={(e) => setRegBirthYear(e.target.value)}
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md font-semibold text-on-surface">
                    Số điện thoại <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                      call
                    </span>
                    <input
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="0912345678"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md font-semibold text-on-surface">
                    Email <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                      mail
                    </span>
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="minh.nguyen@gmail.com"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label-md text-label-md font-semibold text-on-surface">
                  Tên đăng nhập <span className="text-error">*</span>
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                    person
                  </span>
                  <input
                    type="text"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="nguyenvanminh"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md font-semibold text-on-surface">
                    Mật khẩu <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                      lock
                    </span>
                    <input
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Tối thiểu 4 ký tự"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md font-semibold text-on-surface">
                    Xác nhận mật khẩu <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                      lock_reset
                    </span>
                    <input
                      type="password"
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      placeholder="Nhập lại mật khẩu"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-error-container text-on-error-container text-body-sm font-medium flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full h-11 mt-1 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-bold shadow-md transition-all flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[20px]">person_add</span>
                <span>Hoàn tất đăng ký &amp; Đặt lịch ngay</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
