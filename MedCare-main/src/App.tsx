import React from 'react';
import { LayoutShell } from './components/LayoutShell';
import { ToastContainer } from './components/Toast';
import { ClinicProvider, useClinic } from './context/ClinicContext';
import { AuthPage } from './pages/AuthPage';
import { DoctorPortalSchedulePage } from './pages/doctor/DoctorPortalSchedulePage';
import { AppointmentDetailPage } from './pages/patient/AppointmentDetailPage';
import { BookingPage } from './pages/patient/BookingPage';
import { MyAppointmentsPage } from './pages/patient/MyAppointmentsPage';
import { ProfilePage } from './pages/patient/ProfilePage';
import { DoctorsSchedulePage } from './pages/staff/DoctorsSchedulePage';
import { ReceptionCheckInPage } from './pages/staff/ReceptionCheckInPage';
import { RescheduleRequestsPage } from './pages/staff/RescheduleRequestsPage';
import { SlotManagementPage } from './pages/staff/SlotManagementPage';
import { SpecialtiesRoomsPage } from './pages/staff/SpecialtiesRoomsPage';
import { StatisticsReportPage } from './pages/staff/StatisticsReportPage';
import { isRouteAllowedForRole } from './services/scheduleRules';

/** Chon trang dua tren vai tro, dang nhap va route hien tai. */
const AppRouter: React.FC = () => {
  const { isAuthenticated, isLoading, activeRole, activeRoute } = useClinic();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface-variant">
        Đang tải dữ liệu MedCare…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  const renderPage = () => {
    if (activeRole === 'PATIENT') {
      if (!isRouteAllowedForRole('PATIENT', activeRoute)) {
        return <BookingPage />;
      }
      switch (activeRoute) {
        case 'booking':
          return <BookingPage />;
        case 'my-appointments':
          return <MyAppointmentsPage />;
        case 'appointment-detail':
          return <AppointmentDetailPage />;
        case 'profile':
          return <ProfilePage />;
        default:
          return <BookingPage />;
      }
    }

    if (activeRole === 'DOCTOR') {
      if (!isRouteAllowedForRole('DOCTOR', activeRoute)) {
        return <DoctorPortalSchedulePage initialTab="schedule" />;
      }
      switch (activeRoute) {
        case 'doctor-requests':
          return <DoctorPortalSchedulePage initialTab="requests" />;
        case 'profile':
          return <ProfilePage />;
        case 'doctor-schedule':
        default:
          return <DoctorPortalSchedulePage initialTab="schedule" />;
      }
    }

    if (!isRouteAllowedForRole('STAFF', activeRoute)) {
      return <ReceptionCheckInPage />;
    }

    switch (activeRoute) {
      case 'reception':
        return <ReceptionCheckInPage />;
      case 'reschedule-requests':
        return <RescheduleRequestsPage />;
      case 'statistics':
        return <StatisticsReportPage />;
      case 'doctors-schedule':
        return <DoctorsSchedulePage />;
      case 'slot-management':
        return <SlotManagementPage />;
      case 'specialties-rooms':
        return <SpecialtiesRoomsPage />;
      case 'profile':
        return <ProfilePage />;
      default:
        return <ReceptionCheckInPage />;
    }
  };

  return <LayoutShell>{renderPage()}</LayoutShell>;
};

/** Thanh phan goc ket noi trang thai toan cuc, cac trang va thong bao. */
export default function App() {
  return (
    <ClinicProvider>
      <AppRouter />
      <ToastContainer />
    </ClinicProvider>
  );
}
