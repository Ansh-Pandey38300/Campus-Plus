import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowLeft, Gavel, ShieldCheck } from 'lucide-react';
import { verifyResetOtp } from '../services/api';

export default function VerifyOTP() {
  const navigate = useNavigate();
  const location = useLocation();

  const email = location.state?.email;

  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!/^\d{6}$/.test(otp)) {
      setError('Please enter a valid 6-digit OTP.');
      return;
    }

    setLoading(true);

    try {
      const result = await verifyResetOtp(email, otp);

      sessionStorage.setItem(
        'campus_plus_reset_token',
        result.resetToken
      );

      navigate('/reset-password', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!email) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <div className="text-center">
          <p className="text-slate-600">Please request an OTP first.</p>
          <Link to="/forgot-password" className="mt-3 inline-block font-semibold text-blue-600">
            Go back
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-slate-50 px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <Link to="/" className="inline-flex items-center gap-2 text-xl font-extrabold text-blue-700">
          <Gavel size={26} />
          Campus Plus
        </Link>

        <div className="mt-8">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <ShieldCheck size={27} />
          </div>

          <h1 className="text-3xl font-extrabold text-slate-900">
            Verify OTP
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            We've sent a 6-digit verification code to:
          </p>

          <p className="mt-2 break-all font-semibold text-blue-600">
            {email}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          <div>
            <label htmlFor="otp" className="mb-2 block text-sm font-semibold text-slate-700">
              Enter OTP
            </label>

            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              required
              className="w-full rounded-xl border border-slate-200 px-4 py-4 text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? 'Verifying...' : 'Verify OTP'}
          </button>
        </form>

        <Link to="/forgot-password" className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600">
          <ArrowLeft size={16} />
          Request another OTP
        </Link>
      </section>
    </main>
  );
}