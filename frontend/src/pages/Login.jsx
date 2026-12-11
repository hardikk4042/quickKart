// src/pages/Login.jsx
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Zap, Mail, Lock, ShieldCheck, ArrowLeft } from 'lucide-react';
import { useAuth } from '@hooks/useAuth';

export default function Login() {
  const { login, verifyOtp, resendOtp, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = params.get('redirect') || '/';

  const [form, setForm]           = useState({ email: '', password: '' });
  const [showPass, setShowPass]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [errors, setErrors]       = useState({});

  // Step 2: Email OTP challenge state
  const [challenge, setChallenge] = useState(null);
  const [otpCode, setOtpCode]     = useState('');
  const [otpError, setOtpError]   = useState(null);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown]   = useState(0);

  useEffect(() => {
    if (isLoggedIn) {
      navigate(redirect);
    }
  }, [isLoggedIn, navigate, redirect]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (isLoggedIn) return null;

  const validate = () => {
    const e = {};
    if (!form.email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email address';
    if (!form.password) e.password = 'Password is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const redirectByRole = (user) => {
    const role = user?.role?.toUpperCase();
    if (role === 'ADMIN') navigate('/admin');
    else if (role === 'STORE_MANAGER') navigate('/store');
    else if (role === 'DELIVERY_PARTNER') navigate('/delivery');
    else navigate(redirect);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setErrors({});
    const result = await login(form);
    setLoading(false);

    if (result.success && result.otpRequired) {
      setChallenge(result.challenge);
      setOtpCode('');
      setOtpError(null);
      setCooldown(result.challenge?.resendCooldownSeconds || 60);
    } else if (result.success && result.user) {
      redirectByRole(result.user);
    } else if (!result.success) {
      setErrors({ form: result.error });
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleaned = otpCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setOtpError('Please enter the 6-digit verification code from your email.');
      return;
    }

    setLoading(true);
    setOtpError(null);
    const result = await verifyOtp({
      challengeId: challenge.challengeId,
      code: cleaned,
    });
    setLoading(false);

    if (result.success && result.user) {
      redirectByRole(result.user);
    } else {
      setOtpError(result.error || 'Verification failed. Please check the code and try again.');
    }
  };

  const handleResend = async () => {
    if (!challenge?.challengeId || cooldown > 0 || resending) return;
    setResending(true);
    setOtpError(null);
    const result = await resendOtp({ challengeId: challenge.challengeId });
    setResending(false);

    if (result.success && result.challenge) {
      setChallenge(result.challenge);
      setOtpCode('');
      setCooldown(result.challenge.resendCooldownSeconds || 60);
    } else {
      if (result.retryAfterSeconds) setCooldown(result.retryAfterSeconds);
      setOtpError(result.error || 'Could not resend code.');
    }
  };

  const handleBackToCredentials = () => {
    setChallenge(null);
    setOtpCode('');
    setOtpError(null);
    setCooldown(0);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-50 px-4 py-8">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className="bg-white rounded-3xl shadow-card-hover p-8">
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-14 h-14 bg-brand-500 rounded-2xl flex items-center justify-center shadow-brand mb-3">
              {challenge ? (
                <ShieldCheck size={28} className="text-dark-900" />
              ) : (
                <Zap size={28} className="text-dark-900" fill="currentColor" />
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-dark-900">
              {challenge ? 'Verify Your Email' : 'Welcome back'}
            </h1>
            <p className="text-dark-400 text-sm mt-1 text-center">
              {challenge
                ? `Enter the 6-digit code sent to ${challenge.emailMasked || 'your email'}`
                : 'Login to your QuickKart account'}
            </p>
          </div>

          {!challenge ? (
            /* Step 1 — Email & Password */
            <form onSubmit={handleSubmit} noValidate>
              {errors.form && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium" role="alert">
                  {errors.form}
                </div>
              )}

              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-xs font-semibold text-dark-700 mb-1.5 block">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
                    <input
                      type="email"
                      value={form.email}
                      onChange={e => setForm({ ...form, email: e.target.value })}
                      className={`input pl-10 ${errors.email ? 'border-error focus:border-error focus:ring-error/20' : ''}`}
                      placeholder="you@example.com"
                      id="login-email"
                      autoComplete="email"
                    />
                  </div>
                  {errors.email && <p className="text-xs text-error mt-1">{errors.email}</p>}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-dark-700">Password</label>
                    <Link to="/forgot-password" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })}
                      className={`input pl-10 pr-10 ${errors.password ? 'border-error focus:border-error focus:ring-error/20' : ''}`}
                      placeholder="Enter password"
                      id="login-password"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-300 hover:text-dark-600"
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-error mt-1">{errors.password}</p>}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                id="login-submit"
                className="btn-primary w-full py-3.5 text-base mb-5 disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-dark-900 border-t-transparent rounded-full animate-spin" /> Sending code...</>
                ) : 'Continue'}
              </button>

              <p className="text-center text-sm text-dark-500">
                Don't have an account?{' '}
                <Link to="/register" className="text-brand-600 font-semibold hover:text-brand-700">Register</Link>
              </p>
            </form>
          ) : (
            /* Step 2 — 6-Digit Email OTP */
            <form onSubmit={handleVerifyOtp} noValidate>
              {otpError && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium" role="alert">
                  {otpError}
                </div>
              )}

              <div className="mb-5">
                <label htmlFor="login-otp" className="text-xs font-semibold text-dark-700 mb-1.5 block">
                  6-Digit Verification Code
                </label>
                <input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="input text-center text-2xl font-mono tracking-[0.4em] py-3"
                  autoFocus
                />
                <p className="text-[11px] text-dark-400 mt-1.5 text-center">
                  Code expires in 5 minutes. Up to 5 attempts allowed.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                id="login-verify-otp"
                className="btn-primary w-full py-3.5 text-base mb-3 disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-dark-900 border-t-transparent rounded-full animate-spin" /> Verifying...</>
                ) : 'Verify & Login'}
              </button>

              <div className="flex items-center justify-between text-xs pt-2">
                <button
                  type="button"
                  onClick={handleBackToCredentials}
                  className="flex items-center gap-1 text-dark-500 hover:text-dark-900 font-medium"
                >
                  <ArrowLeft size={14} /> Back to credentials
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || resending}
                  className="font-semibold text-brand-600 hover:text-brand-700 disabled:text-dark-300"
                >
                  {resending
                    ? 'Sending...'
                    : cooldown > 0
                      ? `Resend in ${cooldown}s`
                      : 'Resend Code'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// Finalized authentication logic

// UI polish and final bug fixes applied
