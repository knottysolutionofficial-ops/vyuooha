import { Navigate, Route, Routes } from 'react-router-dom';
import { Allowed } from './auth/Allowed';
import { AuthProvider } from './auth/AuthContext';
import { UsersProvider } from './auth/UsersContext';
import { BackupProvider } from './backup/BackupContext';
import { AppLayout } from './layout/AppLayout';
import { NoticeProvider } from './layout/NoticeContext';
import { LeadsProvider } from './leads/LeadsContext';
import { useSmoothScroll } from './motion/useSmoothScroll';
import { BackupPage } from './pages/BackupPage';
import { BillingPage } from './pages/BillingPage';
import { BillPage } from './pages/BillPage';
import { BookingsPage } from './pages/BookingsPage';
import { ChooseBranchPage } from './pages/ChooseBranchPage';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { LeadFormPage } from './pages/LeadFormPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadViewPage } from './pages/LeadViewPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { PostsPage } from './pages/PostsPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';

export function App() {
  useSmoothScroll();

  return (
    <UsersProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/choose-branch" element={<ChooseBranchPage />} />
          <Route
            element={
              <LeadsProvider>
                <NoticeProvider>
                  <BackupProvider>
                    <AppLayout />
                  </BackupProvider>
                </NoticeProvider>
              </LeadsProvider>
            }
          >
            <Route element={<Allowed to="work" />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/leads/new" element={<LeadFormPage />} />
              <Route path="/leads/:leadId" element={<LeadFormPage />} />
              <Route path="/leads/:leadId/view" element={<LeadViewPage />} />
              <Route path="/leads/:leadId/bill" element={<BillPage />} />
              <Route path="/clients" element={<ClientsPage />} />
              <Route path="/billing" element={<BillingPage />} />
              {/* Removals had their own page before */}
              <Route path="/removals" element={<Navigate to="/leads?service=Removal" replace />} />
              <Route path="/follow-ups" element={<FollowUpsPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
            </Route>
            <Route element={<Allowed to="posts" />}>
              <Route path="/posts" element={<PostsPage />} />
            </Route>
            <Route element={<Allowed to="manage" />}>
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/backup" element={<BackupPage />} />
            </Route>
            <Route element={<Allowed to="users" />}>
              <Route path="/users" element={<UsersPage />} />
            </Route>
            <Route element={<Allowed to="artist" />}>
              <Route path="/my-bookings" element={<MyBookingsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </UsersProvider>
  );
}
