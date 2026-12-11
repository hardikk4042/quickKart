// src/pages/ForgotPassword.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, KeyRound, ShieldCheck, CheckCircle2, ArrowLeft } from 'lucide-react';
import { authAPI } from '@services/auth.api';
import toast from 'react-hot-toast';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState(null);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    document.title = 'Forgot Password — QuickKart';
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/\S+@\S+\.\S+/.test(trimmed)) {
      setError('Please enter a valid registered email address.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await authAPI.forgotPassword({ email: trimmed });
      setChallenge(data);
      setOtpCode('');
      setCooldown(data?.resendCooldownSeconds || 60);
      toast.success(`Reset code sent to ${data?.emailMasked || trimmed}`);
    } catch (err) {
      setError(err.message || 'Could not send reset verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const cleanedOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setError('Please enter the 6-digit verification code from your email.');
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(newPassword)) {
      setError('Password must be 8+ characters with at least 1 uppercase, 1 lowercase, and 1 number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await authAPI.resetPassword({
        challengeId: challenge.challengeId,
        code: cleanedOtp,
        newPassword,
      });
      setResetDone(true);
      toast.success('Password updated successfully!');
    } catch (err) {
      setError(err.message || 'Verification failed. Please check the code and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!challenge?.challengeId || cooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    try {
      const next = await authAPI.resendOtp({ challengeId: challenge.challengeId });
      setChallenge(next);
      setOtpCode('');
      setCooldown(next?.resendCooldownSeconds || 60);
      toast.success('New reset code sent to your email.');
    } catch (err) {
      if (err?.retryAfterSeconds) setCooldown(err.retryAfterSeconds);
      setError(err.message || 'Could not resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-50 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-card-hover p-8">
          {/* Header */}
          <div className="flex flex-col items-center mb-7">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${
              resetDone ? 'bg-green-100 text-green-600' : 'bg-brand-500 text-dark-900 shadow-brand'
            }`}>
              {resetDone ? (
                <CheckCircle2 size={28} />
              ) : challenge ? (
                <ShieldCheck size={28} />
              ) : (
                <KeyRound size={26} />
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-dark-900">
              {resetDone
                ? 'Password Updated'
                : challenge
                  ? 'Verify OTP & Reset'
                  : 'Forgot Password?'}
            </h1>
            <p className="text-dark-400 text-sm mt-1 text-center">
              {resetDone
                ? 'Your QuickKart password has been changed successfully.'
                : challenge
                  ? `Enter the 6-digit code sent to ${challenge.emailMasked || 'your email'} and set a new password.`
                  : 'Enter your registered email to receive a 6-digit OTP code.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium" role="alert">
              {error}
            </div>
          )}

          {resetDone ? (
            <div className="space-y-4">
              <Link to="/login" className="btn-primary w-full py-3.5 text-base text-center block">
                Login with New Password
              </Link>
            </div>
          ) : !challenge ? (
            <form onSubmit={handleRequestOtp} noValidate className="space-y-5">
              <div>
                <label htmlFor="forgot-email" className="text-xs font-semibold text-dark-700 mb-1.5 block">
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
                  <input
                    id="forgot-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="input pl-10"
                    autoFocus
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3.5 text-base disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-dark-900 border-t-transparent rounded-full animate-spin" /> Sending OTP...</>
                ) : (
                  'Send Reset OTP'
                )}
              </button>

              <div className="text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-dark-500 hover:text-dark-800"
                >
                  <ArrowLeft size={13} /> Back to Login
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} noValidate className="space-y-4">
              <div>
                <label htmlFor="reset-otp" className="text-xs font-semibold text-dark-700 mb-1.5 block">
                  6-Digit Verification Code
                </label>
                <input
                  id="reset-otp"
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
                <p className="text-[11px] text-dark-400 mt-1 text-center">
                  Code expires in 5 minutes · max 5 attempts.
                </p>
              </div>

              <div>
                <label htmlFor="reset-new-password" className="text-xs font-semibold text-dark-700 mb-1.5 block">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
                  <input
                    id="reset-new-password"
                    type={showPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars, upper, lower & number"
                    autoComplete="new-password"
                    className="input pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-300 hover:text-dark-600"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-confirm-password" className="text-xs font-semibold text-dark-700 mb-1.5 block">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
                  <input
                    id="reset-confirm-password"
                    type={showPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    className="input pl-10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="btn-primary w-full py-3.5 text-base disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-dark-900 border-t-transparent rounded-full animate-spin" /> Resetting password...</>
                ) : (
                  'Verify OTP & Reset Password'
                )}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setChallenge(null);
                    setOtpCode('');
                    setError(null);
                    setCooldown(0);
                  }}
                  className="inline-flex items-center gap-1 text-dark-500 hover:text-dark-800 font-medium"
                >
                  <ArrowLeft size={13} /> Change email
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || resending}
                  className="text-brand-600 font-semibold hover:text-brand-700 disabled:text-dark-300 disabled:cursor-not-allowed"
                >
                  {resending
                    ? 'Sending...'
                    : cooldown > 0
                      ? `Resend in ${cooldown}s`
                      : 'Resend code'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
