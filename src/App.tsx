import { BrowserRouter as Router, Navigate, Route, Routes, useOutletContext } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, isAdmin } from './lib/firebase';
import AdminAuth from './pages/AdminAuth';
import AdminLayout, { type AdminContext } from './components/AdminLayout';
import Dashboard from './pages/Dashboard';
import UserManagement from './pages/UserManagement';
import CommunityModeration from './pages/CommunityModeration';
import Analytics from './pages/Analytics';

function UsersPage() {
  const { users, reload } = useOutletContext<AdminContext>();
  return <UserManagement users={users} onRefresh={reload} />;
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const allowed = !!user && isAdmin(user.email);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setLoading(false); }), []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" role="status" aria-label="Loading" />
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/auth" element={allowed ? <Navigate to="/dashboard" replace /> : <AdminAuth />} />
        <Route element={allowed ? <AdminLayout /> : <Navigate to="/auth" replace />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/community" element={<CommunityModeration />} />
          <Route path="/analytics" element={<Analytics />} />
        </Route>
        <Route path="/" element={<Navigate to={allowed ? '/dashboard' : '/auth'} replace />} />
        <Route path="*" element={<Navigate to={allowed ? '/dashboard' : '/auth'} replace />} />
      </Routes>
    </Router>
  );
}

export default App;
