import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { Allowed } from './auth/Allowed';
import { AuthProvider } from './auth/AuthContext';
import { UsersProvider } from './auth/UsersContext';
import { AttendanceProvider } from './attendance/AttendanceContext';
import { BackupProvider } from './backup/BackupContext';
import { AppLayout } from './layout/AppLayout';
import { NoticeProvider } from './layout/NoticeContext';
import { LeadsProvider } from './leads/LeadsContext';
import { useSmoothScroll } from './motion/useSmoothScroll';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { AttendancePage } from './pages/AttendancePage';
import { BackupPage } from './pages/BackupPage';
import { BillingPage } from './pages/BillingPage';
import { BillPage } from './pages/BillPage';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { LeadFormPage } from './pages/LeadFormPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadViewPage } from './pages/LeadViewPage';
import { LoginPage } from './pages/LoginPage';
import { MyAttendancePage } from './pages/MyAttendancePage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { MyPerformancePage } from './pages/MyPerformancePage';
import { PostsPage } from './pages/PostsPage';
import { PricesPage } from './pages/PricesPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { ReportsPage } from './pages/ReportsPage';
import { StockPage } from './pages/StockPage';
import { UsersPage } from './pages/UsersPage';
import { WelcomePage } from './pages/WelcomePage';
import { RatingsProvider } from './performance/RatingsContext';
import { StockProvider } from './stock/StockContext';

/** Bookings had their own page before. They are the lists on Appointments now. */
function OldBookings() {
  const view = useSearchParams()[0].get('view');
  const list = view === 'completed' || view === 'cancelled' ? view : 'booked';
  return <Navigate to={`/appointments?view=${list}`} replace />;
}

export function App() {
  useSmoothScroll();

  return (
    <UsersProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route
            element={
              <LeadsProvider>
                <NoticeProvider>
                  <RatingsProvider>
                    <AttendanceProvider>
                      <StockProvider>
                        <BackupProvider>
                          <AppLayout />
                        </BackupProvider>
                      </StockProvider>
                    </AttendanceProvider>
                  </RatingsProvider>
                </NoticeProvider>
              </LeadsProvider>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route element={<Allowed to="work" />}>
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/leads/new" element={<LeadFormPage />} />
              <Route path="/leads/:leadId" element={<LeadFormPage />} />
              <Route path="/leads/:leadId/view" element={<LeadViewPage />} />
              <Route path="/leads/:leadId/bill" element={<BillPage />} />
              <Route path="/clients" element={<ClientsPage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/stock" element={<StockPage />} />
              <Route path="/purchases" element={<PurchasesPage />} />
              <Route path="/prices" element={<PricesPage />} />
              {/* Removals had their own page before */}
              <Route path="/removals" element={<Navigate to="/leads?service=Removal" replace />} />
              <Route path="/follow-ups" element={<FollowUpsPage />} />
              <Route path="/appointments" element={<AppointmentsPage />} />
              <Route path="/bookings" element={<OldBookings />} />
            </Route>
            <Route element={<Allowed to="posts" />}>
              <Route path="/posts" element={<PostsPage />} />
            </Route>
            <Route element={<Allowed to="manage" />}>
              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/backup" element={<BackupPage />} />
            </Route>
            <Route element={<Allowed to="users" />}>
              <Route path="/users" element={<UsersPage />} />
            </Route>
            <Route element={<Allowed to="artist" />}>
              <Route path="/my-bookings" element={<MyBookingsPage />} />
            </Route>
            <Route element={<Allowed to="attend" />}>
              <Route path="/my-attendance" element={<MyAttendancePage />} />
            </Route>
            <Route element={<Allowed to="own" />}>
              <Route path="/my-performance" element={<MyPerformancePage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </UsersProvider>
  );
}
