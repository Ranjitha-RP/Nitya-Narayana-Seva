import React, { useState, useEffect, useRef } from 'react';
import { useSeva } from '../../context/SevaContext';
import {
  ShieldCheck,
  X,
  Phone,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ArrowLeft,
  MessageSquare,
} from 'lucide-react';

interface CoordinatorLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: () => void;
}

export const CoordinatorLoginModal: React.FC<CoordinatorLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
}) => {
  const { requestCoordinatorLogin, verifyCoordinatorOtp } = useSeva();

  // Inputs always start completely blank every time the modal opens
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [verificationCode, setVerificationCode] = useState<string | null>(null);
  const [step, setStep] = useState<'phone' | 'otp' | 'already-registered'>('phone');
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPhone('');
      setOtp('');
      setVerificationCode(null);
      setStep('phone');
      setResendNotice(null);
      setError(null);
      setIsLoading(false);
    }
    return () => {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResendNotice(null);

    const cleanPhone = phone.trim().replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await requestCoordinatorLogin(cleanPhone);

      if (res.status === 'NOT_REGISTERED') {
        setError('Number not registered. Only the authorized coordinator mobile number can log in.');
        return;
      }

      if (res.status === 'INVALID') {
        setError(res.error || 'Please enter a valid 10-digit mobile number.');
        return;
      }

      if (res.status === 'ALREADY_REGISTERED') {
        setStep('already-registered');
        redirectTimerRef.current = window.setTimeout(() => {
          setPhone('');
          setOtp('');
          setVerificationCode(null);
          onLoginSuccess();
          onClose();
        }, 1200);
        return;
      }

      if (res.status === 'OTP_SENT') {
        setOtp('');
        setVerificationCode(res.codePreview || null);
        setResendNotice(null);
        setStep('otp');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResendNotice(null);

    const cleanOtp = otp.trim().replace(/\D/g, '');
    if (cleanOtp.length !== 4) {
      setError('Code not correct. Please enter the 4-digit code shown above to prove you are a human.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await verifyCoordinatorOtp(phone, cleanOtp);
      if (res.success) {
        setPhone('');
        setOtp('');
        setVerificationCode(null);
        setResendNotice(null);
        onLoginSuccess();
        onClose();
      } else {
        setError(res.error || 'Code not correct. Please enter the exact 4-digit code shown above and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setResendNotice(null);
    setOtp('');
    setIsLoading(true);
    try {
      const res = await requestCoordinatorLogin(phone);
      if (res.status === 'OTP_SENT') {
        setVerificationCode(res.codePreview || null);
        setResendNotice('A new 4-digit verification code has been generated above.');
      } else if (res.status === 'NOT_REGISTERED') {
        setError('Number not registered.');
        setStep('phone');
      } else if (res.error) {
        setError(res.error);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-[#FFFDF7] rounded-3xl shadow-2xl border border-[#45382F]/15 overflow-hidden">
        {/* Header */}
        <div className="bg-[#45382F] text-white p-6 sm:p-7 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-full hover:bg-white/10 text-white transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-white p-0.5 border border-[#C49A45]/40 shrink-0 shadow-xs overflow-hidden flex items-center justify-center">
              <img
                src="/assets/aistudio/image_81b81f34.png"
                alt="NNS Emblem"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C49A45]">
                <ShieldCheck className="w-4 h-4 text-[#C49A45]" />
                <span>Authorized Access Only</span>
              </div>
              <h2 className="font-serif text-2xl font-bold tracking-tight text-white">
                Coordinator Login
              </h2>
            </div>
          </div>
          <p className="text-xs text-white/80 mt-2">
            Nitya Narayana Seva • Kidwai Memorial Institute of Oncology, Bengaluru
          </p>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-8 max-h-[80vh] overflow-y-auto">
          {step === 'already-registered' ? (
            <div className="text-center py-4 space-y-4 animate-fadeIn">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-xl font-bold text-[#45382F]">
                  Already Registered
                </h3>
                <p className="text-xs text-[#45382F]/75 leading-relaxed">
                  Verified coordinator number <strong>+91 {phone}</strong> recognized. Taking you to the Coordinator Portal...
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (redirectTimerRef.current) {
                    window.clearTimeout(redirectTimerRef.current);
                    redirectTimerRef.current = null;
                  }
                  setPhone('');
                  setOtp('');
                  onLoginSuccess();
                  onClose();
                }}
                className="w-full py-3 px-5 rounded-2xl bg-[#C49A45] hover:bg-[#A57F32] text-white text-xs font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Enter Coordinator Portal</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : step === 'phone' ? (
            <form onSubmit={handlePhoneSubmit} className="space-y-4">
              {error && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 animate-shake">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-medium">{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                  Coordinator Phone Number <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setError(null);
                    }}
                    required
                    maxLength={10}
                    autoComplete="off"
                    placeholder="Enter 10-digit coordinator mobile number"
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-[#45382F]/20 text-[#45382F] text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-[#C49A45] placeholder:text-[#45382F]/35 placeholder:text-xs"
                  />
                </div>
                <p className="text-[11px] text-[#45382F]/65 mt-1.5 pl-1">
                  First-time sign-in verifies with an on-screen 4-digit human verification code. Returning verified coordinators sign in directly.
                </p>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#C49A45] hover:bg-[#A57F32] text-white text-xs font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-60"
                >
                  <span>{isLoading ? 'Checking Number...' : 'Continue with Phone Number'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleOtpSubmit} className="space-y-4">
              {error && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 animate-shake">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-medium">{error}</span>
                </div>
              )}

              {/* On-Screen Human Verification Code Box */}
              <div className="p-3.5 rounded-2xl bg-[#F5EEDC] border border-[#C49A45]/30 text-xs text-[#45382F] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#C49A45]" />
                    <span>Human Verification Code (+91 {phone})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('phone');
                      setOtp('');
                      setVerificationCode(null);
                      setResendNotice(null);
                      setError(null);
                    }}
                    className="text-[11px] font-semibold text-[#C49A45] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Change</span>
                  </button>
                </div>
                {verificationCode && (
                  <div className="flex items-center gap-2.5 pt-0.5">
                    <span className="text-xs font-medium text-[#45382F]/80">Verification Code:</span>
                    <span className="px-3 py-1 rounded-xl bg-white border border-[#C49A45]/40 font-mono text-lg font-bold tracking-[0.25em] text-[#45382F] shadow-2xs select-all">
                      {verificationCode}
                    </span>
                  </div>
                )}
                <p className="text-[11px] text-[#45382F]/80">
                  Enter the code shown above in the box below to prove you are a human.
                </p>
                {resendNotice && (
                  <p className="text-[11px] font-semibold text-emerald-700">
                    {resendNotice}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                  Enter Code Shown Above <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setError(null);
                    }}
                    required
                    maxLength={4}
                    autoComplete="off"
                    placeholder="Enter the 4-digit code shown above"
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-[#45382F]/20 text-[#45382F] font-mono text-base font-bold tracking-[0.35em] focus:outline-hidden focus:ring-2 focus:ring-[#C49A45] placeholder:text-xs placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[#45382F]/35"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] px-1">
                <span className="text-[#45382F]/60">Need a different code?</span>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={isLoading}
                  className="font-semibold text-[#C49A45] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Generate New Code</span>
                </button>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#C49A45] hover:bg-[#A57F32] text-white text-xs font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-60"
                >
                  <span>{isLoading ? 'Checking Code...' : 'Verify Code & Enter Portal'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
