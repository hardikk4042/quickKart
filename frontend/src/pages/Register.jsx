// src/pages/Register.jsx
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Zap, Mail, Lock, User, Phone, ShieldCheck, ArrowLeft } from 'lucide-react';
import { useAuth } from '@hooks/useAuth';

function RegisterField({ id, label, icon: Icon, type = 'text', field, value, onChange, placeholder, error, extra }) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-dark-700 mb-1.5 block">{label}</label>
      <div className="relative">
        <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
        <input
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(field, e.target.value)}
          className={`input pl-10 ${extra ? 'pr-10' : ''} ${error ? 'border-error focus:border-error focus:ring-error/20' : ''}`}
          autoComplete={field}
        />
        {extra}
      </div>
      {error && <p className="text-xs text-error mt-1">{error}</p>}
    </div>
  );
}

export default function Register() {
  const { register, verifyOtp, resendOtp, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const [form, setForm]         = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [errors, setErrors]     = useState({});

  // Email OTP verification step after registration
  const [challenge, setChallenge] = useState(null);
  const [otpCode, setOtpCode]     = useState('');
  const [otpError, setOtpError]   = useState(null);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown]   = useState(0);

  useEffect(() => {
    if (isLoggedIn) {
      navigate('/');
    }
  }, [isLoggedIn, navigate]);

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
    if (!form.name.trim())    e.name = 'Name is required';
    if (!form.email.trim())   e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email address';

    if (form.phone.trim() && !/^\+?[\d\s\-()]{7,15}$/.test(form.phone.trim())) {
      e.phone = 'Enter a valid phone number';
    }

    if (!form.password) {
      e.password = 'Password is required';
    } else if (form.password.length < 8) {
      e.password = 'Password must be at least 8 characters long';
    } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.password)) {
      e.password = 'Must contain at least 1 uppercase, 1 lowercase, and 1 number';
    }

    if (form.password !== form.confirmPassword) {
      e.confirmPassword = 'Passwords do not match';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
    };
    const result = await register(payload);
    setLoading(false);

    if (result.success && result.otpRequired) {
      setChallenge(result.challenge);
      setOtpCode('');
      setOtpError(null);
      setCooldown(result.challenge?.resendCooldownSeconds || 60);
    } else if (result.success) {
      navigate('/');
    } else {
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
      isNewAccount: true,
    });
    setLoading(false);

    if (result.success) {
      navigate('/');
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

  const updateField = (field, val) => setForm((prev) => ({ ...prev, [field]: val }));

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-50 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-card-hover p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="w-14 h-14 bg-brand-500 rounded-2xl flex items-center justify-center shadow-brand mb-3">
              {challenge ? (
                <ShieldCheck size={28} className="text-dark-900" />
              ) : (
                <Zap size={28} className="text-dark-900" fill="currentColor" />
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-dark-900">
              {challenge ? 'Verify Your Email' : 'Create Account'}
            </h1>
            <p className="text-dark-400 text-sm mt-1 text-center">
              {challenge
                ? `Enter the 6-digit code sent to ${challenge.emailMasked || 'your email'}`
                : 'Join QuickKart — Everything delivered fast'}
            </p>
          </div>

          {!challenge ? (
            <form onSubmit={handleSubmit} noValidate>
              {errors.form && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium" role="alert">
                  {errors.form}
                </div>
              )}

              <div className="space-y-4 mb-6">
                <RegisterField id="reg-name" label="Full Name" icon={User} field="name" value={form.name} onChange={updateField} placeholder="Hardik" error={errors.name} />
                <RegisterField id="reg-email" label="Email" icon={Mail} field="email" type="email" value={form.email} onChange={updateField} placeholder="you@example.com" error={errors.email} />
                <RegisterField id="reg-phone" label="Phone Number (Optional)" icon={Phone} field="phone" type="tel" value={form.phone} onChange={updateField} placeholder="9876543210" error={errors.phone} />
                <div>
                  <label htmlFor="reg-pass" className="text-xs font-semibold text-dark-700 mb-1.5 block">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
                    <input id="reg-pass" type={showPass ? 'text' : 'password'} value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })}
                      className={`input pl-10 pr-10 ${errors.password ? 'border-error' : ''}`}
                      placeholder="e.g. Password123!" autoComplete="new-password" />
                    <button type="button" onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-300 hover:text-dark-600">
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.password ? (
                    <p className="text-xs text-error mt-1">{errors.password}</p>
                  ) : (
                    <p className="text-[11px] text-dark-400 mt-1">
                      Min 8 chars, 1 uppercase (A-Z), 1 lowercase (a-z), 1 number (0-9).
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="reg-confirm" className="text-xs font-semibold text-dark-700 mb-1.5 block">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-300" size={16} />
                    <input id="reg-confirm" type="password" value={form.confirmPassword}
                      onChange={e => setForm({ ...form, confirmPassword: e.target.value })}
                      className={`input pl-10 ${errors.confirmPassword ? 'border-error' : ''}`}
                      placeholder="Repeat password" autoComplete="new-password" />
                  </div>
                  {errors.confirmPassword && <p className="text-xs text-error mt-1">{errors.confirmPassword}</p>}
                </div>
              </div>

              <p className="text-xs text-dark-400 mb-5 leading-relaxed">
                By creating an account, you agree to our{' '}
                <a href="#" className="text-brand-600 font-medium">Terms of Service</a> and{' '}
                <a href="#" className="text-brand-600 font-medium">Privacy Policy</a>.
              </p>

              <button type="submit" disabled={loading} id="register-submit"
                className="btn-primary w-full py-3.5 text-base mb-5 disabled:opacity-70 flex items-center justify-center gap-2">
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-dark-900 border-t-transparent rounded-full animate-spin" /> Creating account...</>
                ) : 'Create Account'}
              </button>

              <p className="text-center text-sm text-dark-500">
                Already have an account?{' '}
                <Link to="/login" className="text-brand-600 font-semibold hover:text-brand-700">Login</Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} noValidate>
              {otpError && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium" role="alert">
                  {otpError}
                </div>
              )}

              <div className="mb-5">
                <label htmlFor="register-otp" className="text-xs font-semibold text-dark-700 mb-1.5 block">
                  6-Digit Verification Code
                </label>
                <input
                  id="register-otp"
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
                  Verify your email to activate your QuickKart session.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                id="register-verify-otp"
                className="btn-primary w-full py-3.5 text-base mb-3 disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-dark-900 border-t-transparent rounded-full animate-spin" /> Verifying...</>
                ) : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between text-xs pt-2">
                <Link to="/login" className="flex items-center gap-1 text-dark-500 hover:text-dark-900 font-medium">
                  <ArrowLeft size={14} /> Go to Login
                </Link>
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
