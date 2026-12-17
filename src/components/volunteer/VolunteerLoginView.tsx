import React, { useState, useEffect } from 'react';
import { useSeva } from '../../context/SevaContext';
import {
  User,
  Phone,
  MapPin,
  KeyRound,
  AlertCircle,
  ArrowRight,
  Heart,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';

interface VolunteerLoginViewProps {
  onLoginSuccess: () => void;
  onBackHome?: () => void;
}

const BENGALURU_AREAS = [
  'Indiranagar',
  'Jayanagar',
  'Koramangala',
  'Malleshwaram',
  'Rajajinagar',
  'Whitefield',
  'HSR Layout',
  'BTM Layout',
  'Basavanagudi',
  'Banashankari',
  'JP Nagar',
  'Hebbal',
  'Yelahanka',
  'Marathahalli',
  'Electronic City',
  'Sadashivanagar',
  'Kalyan Nagar',
  'Vijayanagar',
  'MG Road / Shivajinagar',
  'Wilson Garden',
];

export const VolunteerLoginView: React.FC<VolunteerLoginViewProps> = ({
  onLoginSuccess,
  onBackHome,
}) => {
  const { requestVolunteerLogin, verifyVolunteerOtp } = useSeva();

  // All inputs strictly start completely blank every time the login screen opens
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bengaluruLocation, setBengaluruLocation] = useState('');
  const [otp, setOtp] = useState('');
  const [verificationCode, setVerificationCode] = useState<string | null>(null);
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setName('');
    setPhone('');
    setBengaluruLocation('');
    setOtp('');
    setVerificationCode(null);
    setStep('details');
    setResendNotice(null);
    setError(null);
  }, []);

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResendNotice(null);

    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please enter your full name.');
      return;
    }

    const cleanPhone = phone.trim().replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    const cleanLocation = bengaluruLocation.trim();
    if (!cleanLocation) {
      setError('Please enter your location in Bengaluru (e.g. Indiranagar, Jayanagar).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await requestVolunteerLogin({
        name: cleanName,
        phone: cleanPhone,
        bengaluruLocation: cleanLocation,
      });

      if (res.status === 'INVALID') {
        setError(res.error || 'Please verify your details and try again.');
        return;
      }

      if (res.status === 'ALREADY_VERIFIED') {
        setName('');
        setPhone('');
        setBengaluruLocation('');
        setOtp('');
        setVerificationCode(null);
        onLoginSuccess();
        return;
      }

      if (res.status === 'OTP_SENT') {
        setOtp('');
        setVerificationCode(res.codePreview || null);
        setResendNotice(null);
        setStep('otp');
      }
    } finally {
      setIsSubmitting(false);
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

    setIsSubmitting(true);
    try {
      const res = await verifyVolunteerOtp(phone, cleanOtp);
      if (res.success) {
        setName('');
        setPhone('');
        setBengaluruLocation('');
        setOtp('');
        setVerificationCode(null);
        setResendNotice(null);
        onLoginSuccess();
      } else {
        setError(res.error || 'Code not correct. Please enter the exact 4-digit code shown above and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setResendNotice(null);
    setOtp('');
    setIsSubmitting(true);
    try {
      const res = await requestVolunteerLogin({
        name: name.trim(),
        phone: phone.trim(),
        bengaluruLocation: bengaluruLocation.trim(),
      });
      if (res.status === 'OTP_SENT') {
        setVerificationCode(res.codePreview || null);
        setResendNotice('A new 4-digit verification code has been generated above.');
      } else if (res.status === 'ALREADY_VERIFIED') {
        onLoginSuccess();
      } else if (res.error) {
        setError(res.error);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Info Panel */}
        <div className="lg:col-span-5 bg-[#45382F] text-[#FFFDF7] rounded-3xl p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden shadow-xl">
          <div className="absolute -bottom-16 -right-16 w-48 h-48 rounded-full bg-[#C49A45]/15 blur-2xl pointer-events-none" />

          <div className="space-y-6 relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-white p-0.5 border border-[#C49A45]/50 shrink-0 shadow-xs overflow-hidden flex items-center justify-center">
                <img
                  src="/assets/aistudio/image_81b81f34.png"
                  alt="NNS Emblem"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#C49A45] block">
                  Nitya Narayana Seva
                </span>
                <span className="font-serif text-lg font-bold text-white">
                  Volunteer Portal
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h1 className="font-serif text-3xl sm:text-4xl font-bold leading-tight text-white">
                Serve with Love. <span className="text-[#C49A45]">Join the Seva.</span>
              </h1>
              <p className="text-sm text-white/80 leading-relaxed">
                Complete a quick 4-digit human verification code check to explore upcoming food distribution shifts at Kidwai Memorial Institute of Oncology and manage your volunteer profile.
              </p>
            </div>

            <div className="space-y-3 pt-2 text-xs text-white/85">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#819B82] shrink-0 mt-0.5" />
                <span>Fast 4-digit verification code for new numbers; verified numbers sign in directly</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#819B82] shrink-0 mt-0.5" />
                <span>Register instantly for daily Seva dates and view your Seva Pass</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#819B82] shrink-0 mt-0.5" />
                <span>Save extra profile details in My Account for future Seva visits</span>
              </div>
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-white/15 flex items-center justify-between text-xs text-white/70 relative z-10">
            <span className="flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-[#C49A45] fill-current" />
              <span>A Little Help. A Lot of Humanity.</span>
            </span>
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1 text-[#C49A45] hover:underline font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Login / OTP Verification Form Card */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-10 border border-[#45382F]/15 shadow-xl">
          <div className="space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EEDC] text-[#C49A45] text-[11px] font-semibold uppercase tracking-wider mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{step === 'otp' ? 'Step 2 · Human Verification Code' : 'Volunteer Sign In'}</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#45382F]">
                {step === 'otp' ? 'Verify You Are a Human' : 'Volunteer Login & Verification'}
              </h2>
              <p className="text-xs text-[#45382F]/70 mt-1">
                {step === 'otp'
                  ? 'Enter the 4-digit code shown below to prove you are a human and complete login.'
                  : 'Enter your name, 10-digit mobile number, and your Bengaluru neighbourhood to continue.'}
              </p>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="font-medium leading-relaxed">{error}</span>
              </div>
            )}

            {step === 'details' ? (
              <form onSubmit={handleDetailsSubmit} className="space-y-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setError(null);
                      }}
                      required
                      autoComplete="off"
                      placeholder="Enter your full name"
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45] placeholder:text-[#45382F]/35"
                    />
                  </div>
                </div>

                {/* Mobile Number */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Phone Number <span className="text-rose-500">*</span>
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
                      placeholder="Enter 10-digit mobile number"
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45] placeholder:text-[#45382F]/35"
                    />
                  </div>
                  <p className="text-[11px] text-[#45382F]/60 mt-1 pl-1">
                    New numbers verify with an on-screen 4-digit code. Previously verified numbers log in directly.
                  </p>
                </div>

                {/* Location in Bengaluru */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Location in Bengaluru <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                    <input
                      type="text"
                      list="bengaluru-areas-list"
                      value={bengaluruLocation}
                      onChange={(e) => {
                        setBengaluruLocation(e.target.value);
                        setError(null);
                      }}
                      required
                      autoComplete="off"
                      placeholder="e.g. Indiranagar, Jayanagar, Whitefield, Koramangala"
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45] placeholder:text-[#45382F]/35"
                    />
                    <datalist id="bengaluru-areas-list">
                      {BENGALURU_AREAS.map((area) => (
                        <option key={area} value={area} />
                      ))}
                    </datalist>
                  </div>
                  <p className="text-[11px] text-[#45382F]/60 mt-1 pl-1">
                    Type or choose the Bengaluru area you are travelling from.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 px-5 rounded-2xl bg-[#C49A45] hover:bg-[#A57F32] text-white text-xs font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-60"
                  >
                    <span>{isSubmitting ? 'Checking Number...' : 'Continue & Verify Number'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleOtpSubmit} className="space-y-4">
                {/* On-Screen Human Verification Code Box */}
                <div className="p-4 rounded-2xl bg-[#F5EEDC] border border-[#C49A45]/30 text-xs text-[#45382F] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4 text-[#C49A45]" />
                      <span>Human Verification Code for +91 {phone}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setStep('details');
                        setOtp('');
                        setVerificationCode(null);
                        setResendNotice(null);
                        setError(null);
                      }}
                      className="text-[11px] font-semibold text-[#C49A45] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>Change Details</span>
                    </button>
                  </div>
                  <div className="text-[11px] text-[#45382F]/75">
                    Volunteer: <strong>{name}</strong> • Location: <strong>{bengaluruLocation}</strong>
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
                    Please enter the code shown above in the field below to prove you are a human.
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
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] font-mono text-base font-bold tracking-[0.35em] focus:outline-hidden focus:ring-2 focus:ring-[#C49A45] placeholder:text-xs placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[#45382F]/35"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] px-1">
                  <span className="text-[#45382F]/60">Need a different code?</span>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isSubmitting}
                    className="font-semibold text-[#C49A45] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Generate New Code</span>
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 px-5 rounded-2xl bg-[#C49A45] hover:bg-[#A57F32] text-white text-xs font-semibold uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-60"
                  >
                    <span>{isSubmitting ? 'Checking Code...' : 'Verify Code & Enter Portal'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
