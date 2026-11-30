import { Route, Routes } from 'react-router';

import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import GuestRoute from './components/GuestRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import VerifyOTP from './pages/VerifyOTP';
import ResetPassword from './pages/ResetPassword';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import Dashboard from './pages/Dashboard';
import RequestList from './pages/RequestList';
import CreateRequest from './pages/CreateRequest';
import RequestOffers from './pages/RequestOffers';
import SellerItems from './pages/SellerItems';
import DealDetails from './pages/DealDetails';
import Profile from './pages/Profile';

import AdminRoute from './components/AdminRoute';
import AdminDashboard from './pages/AdminDashboard';
import AdminUsers from './pages/AdminUsers';
import AdminComplaints from './pages/AdminComplaints';
import AdminReports from './pages/AdminReports';
import AdminTransactions from './pages/AdminTransactions';
import AdminDbmsLab from './pages/AdminDbmsLab';

function ForgotPasswordPlaceholder() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-20">

      <div className="max-w-md text-center">

        <h1 className="text-2xl font-bold text-slate-900">
          Forgot Password
        </h1>

        <p className="mt-3 text-slate-600">
          Password recovery will be available soon.
        </p>

      </div>

    </main>
  );
}


export default function App() {
  return (

    <div className="flex min-h-screen flex-col">

      <Navbar />

      <Routes>

        <Route
          path="/"
          element={<Home />}
        />

        <Route element={<GuestRoute />}>

          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/register"
            element={<Register />}
          />

          <Route
            path="/forgot-password"
            element={<ForgotPassword />}
          />

          <Route
            path="/verify-otp"
            element={<VerifyOTP />}
          />

          <Route
            path="/reset-password"
            element={<ResetPassword />}
          />

        </Route>

        <Route element={<ProtectedRoute />}>

          <Route
            path="/dashboard"
            element={<Dashboard />}
          />

          <Route
            path="/profile"
            element={<Profile />}
          />

          <Route
            path="/deals/:dealId"
            element={<DealDetails />}
          />

          <Route
            path="/requests"
            element={<RequestList />}
          />

          <Route
            path="/requests/create"
            element={<CreateRequest />}
          />

          <Route
            path="/requests/:requestId/offers"
            element={<RequestOffers />}
          />

        </Route>

        <Route element={<AdminRoute />}>

          <Route
            path="/admin"
            element={<AdminDashboard />}
          />

          <Route
            path="/admin/users"
            element={<AdminUsers />}
          />

          <Route
            path="/admin/complaints"
            element={<AdminComplaints />}
          />

          <Route
            path="/admin/reports"
            element={<AdminReports />}
          />

          <Route
            path="/admin/transactions"
            element={<AdminTransactions />}
          />

          <Route
            path="/admin/dbms-lab"
            element={<AdminDbmsLab />}
          />

        </Route>

        <Route
          path="/seller-items"
          element={<SellerItems />}
        />

        <Route
          path="*"
          element={<NotFound />}
        />

      </Routes>

      <Footer />

    </div>

  );
}