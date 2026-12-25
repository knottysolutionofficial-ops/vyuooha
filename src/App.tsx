import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { UsersProvider } from './auth/UsersContext';
import { AppLayout } from './layout/AppLayout';
import { NoticeProvider } from './layout/NoticeContext';
import { LeadsProvider } from './leads/LeadsContext';
import { useSmoothScroll } from './motion/useSmoothScroll';
import { BillPage } from './pages/BillPage';
import { BookingsPage } from './pages/BookingsPage';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { LeadFormPage } from './pages/LeadFormPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadViewPage } from './pages/LeadViewPage';
import { LoginPage } from './pages/LoginPage';
import { PostsPage } from './pages/PostsPage';
import { RemovalsPage } from './pages/RemovalsPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';

export function App() {
  useSmoothScroll();

  return (
    <UsersProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <LeadsProvider>
                <NoticeProvider>
                  <AppLayout />
                </NoticeProvider>
              </LeadsProvider>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="/leads/new" element={<LeadFormPage />} />
            <Route path="/leads/:leadId" element={<LeadFormPage />} />
            <Route path="/leads/:leadId/view" element={<LeadViewPage />} />
            <Route path="/leads/:leadId/bill" element={<BillPage />} />
            <Route path="/clients" element={<ClientsPage />} />
            <Route path="/removals" element={<RemovalsPage />} />
            <Route path="/follow-ups" element={<FollowUpsPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/posts" element={<PostsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/users" element={<UsersPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </UsersProvider>
  );
}
