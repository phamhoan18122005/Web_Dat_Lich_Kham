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

const AppRouter: React.FC = () => {
  const { isAuthenticated, isLoading, activeRole, activeRoute } = useClinic();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center">
        <div className="flex items-center gap-3 px-5 py-3 rounded-xl bg-surface-container-lowest shadow-sm">
          <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
          <span className="font-body-md text-on-surface-variant">Đang kết nối dữ liệu MedCare...</span>
        </div>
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
      default:
        return <ReceptionCheckInPage />;
    }
  };

  return <LayoutShell>{renderPage()}</LayoutShell>;
};

export default function App() {
  return (
    <ClinicProvider>
      <AppRouter />
      <ToastContainer />
    </ClinicProvider>
  );
}
