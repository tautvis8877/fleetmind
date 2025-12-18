import React from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import CompanyDetailsPage from './pages/CompanyDetailsPage';
import DashboardPage from './pages/DashboardPage';
import CompaniesPage from './pages/CompaniesPage';
import DepartmentsPage from './pages/DepartmentsPage';
import UsersPage from './pages/UsersPage';
import DriverProfilesPage from './pages/DriverProfilesPage';
import VehiclesPage from './pages/VehiclesPage';
import VehicleChecksPage from './pages/VehicleChecksPage';
import RoutesPage from './pages/RoutesPage';
import DailyAssignmentsPage from './pages/DailyAssignmentsPage';
import ProjectsPage from './pages/ProjectsPage';
import TasksPage from './pages/TasksPage';
import ExtraRequestsPage from './pages/ExtraRequestsPage';
import MessagesPage from './pages/MessagesPage';
import NotificationsPage from './pages/NotificationsPage';
import GpsPage from './pages/GpsPage';
import SettingsPage from './pages/SettingsPage';
import AppLayout from './layouts/AppLayout';
import RouteVariantPointsPage from './pages/RouteVariantPointsPage';
import KioskPage from './pages/KioskPage';
import PublicKioskPage from './pages/PublicKioskPage';

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const location = useLocation();
  const token = localStorage.getItem('accessToken');

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* root -> dashboard */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <AppLayout>
              <DashboardPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/companies"
        element={
          <RequireAuth>
            <AppLayout>
              <CompaniesPage />
            </AppLayout>
          </RequireAuth>
        }
      />
<Route
  path="/companies/:org_id"
  element={
    <RequireAuth>
      <AppLayout>
        <CompanyDetailsPage />
      </AppLayout>
    </RequireAuth>
  }
/>
      <Route
        path="/departments"
        element={
          <RequireAuth>
            <AppLayout>
              <DepartmentsPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/users"
        element={
          <RequireAuth>
            <AppLayout>
              <UsersPage />
            </AppLayout>
          </RequireAuth>
        }
      />


      <Route
        path="/driver-profiles"
        element={
          <RequireAuth>
            <AppLayout>
              <DriverProfilesPage />
            </AppLayout>
          </RequireAuth>
        }
      />

<Route
  path="/vehicles"
  element={
    <RequireAuth>
      <AppLayout>
        <VehiclesPage />
      </AppLayout>
    </RequireAuth>
  }
/>
<Route
  path="/kiosk"
  element={
    <RequireAuth>
      <KioskPage />
    </RequireAuth>
  }
/>
<Route path="/public-kiosk/:token" element={<PublicKioskPage />} />
      <Route
        path="/vehicle-checks"
        element={
          <RequireAuth>
            <AppLayout>
              <VehicleChecksPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/routes"
        element={
          <RequireAuth>
            <AppLayout>
              <RoutesPage />
            </AppLayout>
          </RequireAuth>
        }
      />

<Route
  path="/routes/:routeCode"
  element={
    <RequireAuth>
      <AppLayout>
        <RouteVariantPointsPage />
      </AppLayout>
    </RequireAuth>
  }
/>

      <Route
        path="/daily-assignments"
        element={
          <RequireAuth>
            <AppLayout>
              <DailyAssignmentsPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/projects"
        element={
          <RequireAuth>
            <AppLayout>
              <ProjectsPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/tasks"
        element={
          <RequireAuth>
            <AppLayout>
              <TasksPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/extra-requests"
        element={
          <RequireAuth>
            <AppLayout>
              <ExtraRequestsPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/messages"
        element={
          <RequireAuth>
            <AppLayout>
              <MessagesPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/notifications"
        element={
          <RequireAuth>
            <AppLayout>
              <NotificationsPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/gps"
        element={
          <RequireAuth>
            <AppLayout>
              <GpsPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      <Route
        path="/settings"
        element={
          <RequireAuth>
            <AppLayout>
              <SettingsPage />
            </AppLayout>
          </RequireAuth>
        }
      />

      {/* fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
};

export default App;
