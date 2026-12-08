import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import PublicLayout from './components/PublicLayout';
import DashLayout from './components/DashLayout';
import Landing from './pages/public/Landing';
import About from './pages/public/About';
import Browse from './pages/public/Browse';
import BookDetails from './pages/public/BookDetails';
import Login from './pages/public/Login';
import Register from './pages/public/Register';
import ForgotPassword from './pages/public/ForgotPassword';
import VerifyEmail from './pages/public/VerifyEmail';
import StudentDashboard from './pages/student/StudentDashboard';
import MyLoans from './pages/student/MyLoans';
import Notifications from './pages/student/Notifications';
import Profile from './pages/student/Profile';
import Reservations from './pages/student/Reservations';
import Fines from './pages/student/Fines';
import FinesDesk from './pages/librarian/FinesDesk';
import ReservationQueue from './pages/librarian/ReservationQueue';
import AuditLog from './pages/admin/AuditLog';
import StaffDashboard from './pages/librarian/StaffDashboard';
import ManageBooks from './pages/librarian/ManageBooks';
import BookForm from './pages/librarian/BookForm';
import IssueBook from './pages/librarian/IssueBook';
import ReturnBook from './pages/librarian/ReturnBook';
import Overdue from './pages/librarian/Overdue';
import ManageStudents from './pages/librarian/ManageStudents';
import Categories from './pages/librarian/Categories';
import AdminDashboard from './pages/admin/AdminDashboard';
import ManageUsers from './pages/admin/ManageUsers';
import Reports from './pages/admin/Reports';
import Settings from './pages/admin/Settings';

export default function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/about" element={<About />} />
        <Route path="/books" element={<Browse />} />
        <Route path="/books/:id" element={<BookDetails />} />
        <Route path="/login" element={<Login />} />
        <Route path="/librarian/login" element={<Login librarianOnly />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
      </Route>

      {/* Student only */}
      <Route element={<ProtectedRoute roles={['student']} />}>
        <Route element={<DashLayout />}>
          <Route path="/student" element={<StudentDashboard />} />
          <Route path="/student/borrowed" element={<MyLoans mode="current" />} />
          <Route path="/student/history" element={<MyLoans mode="history" />} />
          <Route path="/student/reservations" element={<Reservations />} />
          <Route path="/student/fines" element={<Fines />} />
          <Route path="/student/notifications" element={<Notifications />} />
        </Route>
      </Route>

      {/* Librarian + Admin */}
      <Route element={<ProtectedRoute roles={['librarian', 'admin']} />}>
        <Route element={<DashLayout />}>
          <Route path="/librarian" element={<StaffDashboard />} />
          <Route path="/librarian/books" element={<ManageBooks />} />
          <Route path="/librarian/books/new" element={<BookForm />} />
          <Route path="/librarian/books/:id/edit" element={<BookForm />} />
          <Route path="/librarian/issue" element={<IssueBook />} />
          <Route path="/librarian/return" element={<ReturnBook />} />
          <Route path="/librarian/overdue" element={<Overdue />} />
          <Route path="/librarian/fines" element={<FinesDesk />} />
          <Route path="/librarian/reservations" element={<ReservationQueue />} />
          <Route path="/librarian/students" element={<ManageStudents />} />
          <Route path="/librarian/categories" element={<Categories />} />
          <Route path="/librarian/reports" element={<Reports />} />
        </Route>
      </Route>

      {/* Admin only */}
      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route element={<DashLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<ManageUsers />} />
          <Route path="/admin/categories" element={<Categories />} />
          <Route path="/admin/reports" element={<Reports />} />
          <Route path="/admin/audit" element={<AuditLog />} />
          <Route path="/admin/settings" element={<Settings />} />
        </Route>
      </Route>

      {/* Profile: any logged-in user */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashLayout />}><Route path="/profile" element={<Profile />} /></Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
