import React, { useState } from 'react';
import { useClinic } from '../context/ClinicContext';
import { CLINIC_LOGO_URL } from '../data/seedData';
import { AppRoute, UserRole } from '../types/clinic';
import { Avatar } from './Avatar';

interface NavGroup {
  title: string;
  items: { route: AppRoute; label: string; icon: string; badgeCount?: number }[];
}

export const LayoutShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeRole,
    activeRoute,
    currentPatient,
    currentStaff,
    currentDoctor,
    currentDoctorAccount,
    rescheduleRequests,
    pendingRescheduleCount,
    notifications,
    navigate,
    logout,
    switchPortalRole,
    markAllNotificationsRead,
  } = useClinic();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notiOpen, setNotiOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const doctorPendingCount = rescheduleRequests.filter(
    (r) => r.doctorId === currentDoctor.id && r.status === 'PENDING'
  ).length;

  const PATIENT_NAV: NavGroup[] = [
    {
      title: 'Dịch vụ người bệnh',
      items: [
        { route: 'booking', label: 'Đặt lịch khám', icon: 'calendar_add_on' },
        { route: 'my-appointments', label: 'Lịch hẹn của tôi', icon: 'event_note' },
        { route: 'appointment-detail', label: 'Chi tiết lịch hẹn', icon: 'description' },
      ],
    },
    {
      title: 'Tài khoản',
      items: [{ route: 'profile', label: 'Hồ sơ cá nhân', icon: 'person' }],
    },
  ];

  const DOCTOR_NAV: NavGroup[] = [
    {
      title: 'Không gian Bác sĩ',
      items: [
        { route: 'doctor-schedule', label: 'Lịch làm việc của tôi', icon: 'calendar_month' },
        {
          route: 'doctor-requests',
          label: 'Đề xuất đổi lịch của tôi',
          icon: 'published_with_changes',
          badgeCount: doctorPendingCount,
        },
      ],
    },
  ];

  const STAFF_NAV: NavGroup[] = [
    {
      title: 'Tiếp nhận & Điều phối',
      items: [
        { route: 'reception', label: 'Bàn Tiếp nhận & Check-in', icon: 'check_circle' },
        {
          route: 'reschedule-requests',
          label: 'Yêu cầu đổi lịch BS',
          icon: 'notifications_active',
          badgeCount: pendingRescheduleCount,
        },
        { route: 'statistics', label: 'Thống kê & Báo cáo', icon: 'query_stats' },
      ],
    },
    {
      title: 'Vận hành & Lâm sàng',
      items: [
        { route: 'doctors-schedule', label: 'Quản lý Bác sĩ & Lịch làm việc', icon: 'stethoscope' },
        { route: 'slot-management', label: 'Quản lý Khung khám chi tiết', icon: 'schedule' },
        { route: 'specialties-rooms', label: 'Quản lý Chuyên khoa & Phòng khám', icon: 'domain' },
      ],
    },
  ];

  const navGroups =
    activeRole === 'PATIENT'
      ? PATIENT_NAV
      : activeRole === 'DOCTOR'
        ? DOCTOR_NAV
        : STAFF_NAV;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const displayName =
    activeRole === 'PATIENT'
      ? currentPatient.fullName
      : activeRole === 'DOCTOR'
        ? currentDoctor.fullName
        : currentStaff.fullName;

  const displaySubtitle =
    activeRole === 'PATIENT'
      ? currentPatient.patientCode
      : activeRole === 'DOCTOR'
        ? `${currentDoctor.code} • Bác sĩ`
        : currentStaff.department;

  const displayAvatar =
    activeRole === 'PATIENT'
      ? currentPatient.avatarUrl
      : activeRole === 'DOCTOR'
        ? currentDoctor.avatarUrl
        : currentStaff.avatarUrl;

  const handleNavClick = (route: AppRoute) => {
    navigate(route);
    setMobileMenuOpen(false);
  };

  const otherRoles: { role: UserRole; label: string; icon: string }[] = (
    [
      { role: 'PATIENT', label: 'Phân hệ Người bệnh', icon: 'personal_injury' },
      { role: 'DOCTOR', label: 'Phân hệ Bác sĩ', icon: 'stethoscope' },
      { role: 'STAFF', label: 'Phân hệ Nhân viên', icon: 'admin_panel_settings' },
    ] as const
  ).filter((item) => item.role !== activeRole);

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-on-surface/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col pt-space-lg pb-space-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-space-lg mb-space-lg flex items-center justify-between">
          <div className="flex items-center gap-space-sm">
            <span className="material-symbols-outlined text-primary text-headline-md">
              local_hospital
            </span>
            <div className="flex flex-col">
              <span className="font-title-lg text-title-lg text-on-surface tracking-tight font-bold">
                MedCare
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Clinical Systems
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
            aria-label="Đóng menu"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <nav className="flex-1 px-space-md flex flex-col gap-space-xs overflow-y-auto">
          {navGroups.map((group, idx) => (
            <div key={group.title} className={idx > 0 ? 'mt-space-xs' : ''}>
              <div className="px-space-md pt-space-xs pb-space-xs">
                <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider font-semibold">
                  {group.title}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                {group.items.map((item) => {
                  const isActive = activeRoute === item.route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => handleNavClick(item.route)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full text-left flex items-center justify-between gap-space-xs px-space-md py-space-sm rounded-lg font-label-lg text-label-lg transition-all ${
                        isActive
                          ? 'bg-primary-container text-on-primary-container font-bold shadow-xs'
                          : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                      }`}
                    >
                      <span className="flex items-center gap-space-sm min-w-0">
                        <span className="material-symbols-outlined text-[20px] shrink-0">
                          {item.icon}
                        </span>
                        <span className="leading-snug truncate">{item.label}</span>
                      </span>
                      {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${
                            isActive
                              ? 'bg-white text-primary'
                              : 'bg-tertiary-container text-on-tertiary'
                          }`}
                        >
                          {item.badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Portal Role Badge + Quick Switch (Demo RBAC switcher) */}
        <div className="px-space-md pt-space-sm border-t border-surface-container flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-space-xs px-space-sm py-1.5 rounded-lg bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                {activeRole === 'PATIENT'
                  ? 'badge'
                  : activeRole === 'DOCTOR'
                    ? 'stethoscope'
                    : 'verified_user'}
              </span>
              <span className="font-semibold truncate">
                {activeRole === 'PATIENT'
                  ? 'Vai trò: PATIENT'
                  : activeRole === 'DOCTOR'
                    ? 'Vai trò: DOCTOR'
                    : 'Vai trò: STAFF'}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            {otherRoles.map((opt) => (
              <button
                key={opt.role}
                type="button"
                onClick={() => switchPortalRole(opt.role)}
                className="w-full flex items-center justify-between gap-1.5 px-space-sm py-1.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container-high text-primary font-label-md text-label-md font-semibold transition-colors border border-outline-variant/30"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span className="material-symbols-outlined text-[15px]">{opt.icon}</span>
                  <span className="truncate">{opt.label}</span>
                </span>
                <span className="material-symbols-outlined text-[15px] opacity-70">
                  arrow_forward
                </span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content Container */}
      <div className="lg:pl-64 min-h-screen flex flex-col">
        {/* Top Fixed Header */}
        <header className="fixed top-0 left-0 lg:left-64 right-0 h-16 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 px-space-md lg:px-space-lg flex items-center justify-between">
          <div className="flex items-center gap-space-sm min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-on-surface-variant hover:bg-surface-container"
              aria-label="Mở menu điều hướng"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <img
              src={CLINIC_LOGO_URL}
              alt="MedCare Clinic Logo"
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-lg object-contain shrink-0 bg-primary-fixed/40"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <span className="font-title-md text-title-md text-on-surface font-semibold truncate">
              Phòng Khám Đa Khoa MedCare
            </span>
          </div>

          <div className="flex items-center gap-space-sm sm:gap-space-md relative">
            {/* Staff Quick Alert Badge if Pending Reschedule Requests */}
            {activeRole === 'STAFF' && pendingRescheduleCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('reschedule-requests')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed font-label-md font-bold hover:opacity-90 transition-opacity"
              >
                <span className="material-symbols-outlined text-[17px]">
                  notifications_active
                </span>
                <span className="tabular-nums">
                  {pendingRescheduleCount} yêu cầu đổi lịch BS
                </span>
              </button>
            )}

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotiOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                className="relative p-space-xs rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                title="Thông báo"
              >
                <span className="material-symbols-outlined text-headline-sm leading-none">
                  notifications
                </span>
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-error ring-2 ring-surface" />
                )}
              </button>

              {notiOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/20 overflow-hidden z-50">
                  <div className="px-4 py-3 bg-surface-container-low flex items-center justify-between">
                    <span className="font-title-md text-title-md font-bold text-on-surface">
                      Thông báo ({unreadCount} mới)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="font-label-sm text-label-sm text-primary hover:underline"
                    >
                      Đánh dấu đã đọc
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-surface-container-low">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-body-sm text-on-surface-variant">
                        Chưa có thông báo mới cho phân hệ này.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotiOpen(false);
                            if (n.targetRoute) navigate(n.targetRoute);
                          }}
                          className={`w-full text-left p-3.5 flex items-start gap-3 hover:bg-surface-container-low transition-colors ${
                            !n.read ? 'bg-primary-fixed/15' : ''
                          }`}
                        >
                          <span
                            className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${
                              n.tone === 'warning'
                                ? 'text-tertiary'
                                : n.tone === 'success'
                                  ? 'text-emerald-700'
                                  : 'text-primary'
                            }`}
                          >
                            {n.tone === 'warning'
                              ? 'warning'
                              : n.tone === 'success'
                                ? 'check_circle'
                                : 'event_upcoming'}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="font-label-lg text-label-lg font-semibold text-on-surface">
                              {n.title}
                            </p>
                            <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                              {n.message}
                            </p>
                            <span className="font-label-sm text-label-sm text-outline mt-1 block">
                              {n.time}
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative pl-space-sm border-l border-outline-variant/30">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotiOpen(false);
                }}
                className="flex items-center gap-space-sm rounded-lg py-1 px-1.5 hover:bg-surface-container-low transition-colors"
              >
                <Avatar
                  src={displayAvatar}
                  name={displayName}
                  sizeClass="w-9 h-9"
                  className="ring-2 ring-primary/20"
                />
                <div className="hidden sm:flex flex-col text-left">
                  <span className="font-label-lg text-label-lg text-on-surface font-semibold leading-tight">
                    {displayName}
                  </span>
                  <span className="font-label-sm text-label-sm text-on-surface-variant leading-tight">
                    {displaySubtitle}
                  </span>
                </div>
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant hidden sm:block">
                  expand_more
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/20 py-2 z-50">
                  <div className="px-4 py-2 border-b border-surface-container-low">
                    <p className="font-label-lg text-label-lg font-bold text-on-surface">
                      {displayName}
                    </p>
                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      {activeRole === 'PATIENT'
                        ? `Mã BN: ${currentPatient.patientCode}`
                        : activeRole === 'DOCTOR'
                          ? currentDoctorAccount.roleTitle
                          : currentStaff.roleTitle}
                    </p>
                  </div>
                  {activeRole === 'PATIENT' && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('profile');
                      }}
                      className="w-full text-left px-4 py-2.5 flex items-center gap-2.5 hover:bg-surface-container-low text-body-md text-on-surface"
                    >
                      <span className="material-symbols-outlined text-[18px] text-primary">
                        person
                      </span>
                      <span>Hồ sơ cá nhân</span>
                    </button>
                  )}
                  {otherRoles.map((opt) => (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        switchPortalRole(opt.role);
                      }}
                      className="w-full text-left px-4 py-2.5 flex items-center gap-2.5 hover:bg-surface-container-low text-body-md text-on-surface"
                    >
                      <span className="material-symbols-outlined text-[18px] text-secondary">
                        {opt.icon}
                      </span>
                      <span>Chuyển sang {opt.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                    }}
                    className="w-full text-left px-4 py-2.5 flex items-center gap-2.5 hover:bg-error-container/40 text-body-md text-error font-medium"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="relative pt-20 pb-space-xl px-space-md lg:px-space-lg w-full flex-1">
          {children}
        </main>
      </div>
    </div>
  );
};
