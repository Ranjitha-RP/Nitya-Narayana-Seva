import React, { useState, useEffect } from 'react';
import { useSeva } from '../../context/SevaContext';
import { Gender } from '../../types';
import {
  User,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Save,
  LogOut,
  Calendar,
  ArrowRight,
  Clock,
  Briefcase,
  Languages,
  HeartHandshake,
  FileText,
} from 'lucide-react';

interface VolunteerAccountViewProps {
  onNavigateToOpportunities: () => void;
  onNavigateToRegistrations: () => void;
  onLogout: () => void;
}

export const VolunteerAccountView: React.FC<VolunteerAccountViewProps> = ({
  onNavigateToOpportunities,
  onNavigateToRegistrations,
  onLogout,
}) => {
  const {
    currentVolunteer,
    updateVolunteerProfile,
    registrations,
  } = useSeva();

  // Core & Extra Profile States
  const [name, setName] = useState(currentVolunteer?.name || '');
  const [phone, setPhone] = useState(currentVolunteer?.phone || '');
  const [bengaluruLocation, setBengaluruLocation] = useState(
    currentVolunteer?.bengaluruLocation || currentVolunteer?.city || 'Bengaluru'
  );
  const [gender, setGender] = useState<Gender | ''>(currentVolunteer?.gender || '');
  const [email, setEmail] = useState(currentVolunteer?.email || '');
  const [age, setAge] = useState(currentVolunteer?.age || '');
  const [occupation, setOccupation] = useState(currentVolunteer?.occupation || '');
  const [availability, setAvailability] = useState(currentVolunteer?.availability || '');
  const [languages, setLanguages] = useState(currentVolunteer?.languages || '');
  const [emergencyContact, setEmergencyContact] = useState(currentVolunteer?.emergencyContact || '');
  const [bio, setBio] = useState(currentVolunteer?.bio || '');

  const [profileStatus, setProfileStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (currentVolunteer) {
      setName(currentVolunteer.name || '');
      setPhone(currentVolunteer.phone || '');
      setBengaluruLocation(
        currentVolunteer.bengaluruLocation || currentVolunteer.city || 'Bengaluru'
      );
      setGender(currentVolunteer.gender || '');
      setEmail(currentVolunteer.email || '');
      setAge(currentVolunteer.age || '');
      setOccupation(currentVolunteer.occupation || '');
      setAvailability(currentVolunteer.availability || '');
      setLanguages(currentVolunteer.languages || '');
      setEmergencyContact(currentVolunteer.emergencyContact || '');
      setBio(currentVolunteer.bio || '');
    }
  }, [currentVolunteer]);

  if (!currentVolunteer) return null;

  const cleanPhone = (currentVolunteer.phone || '').replace(/\D/g, '');
  const myRegs = cleanPhone
    ? registrations.filter((r) => (r.mobile || '').replace(/\D/g, '') === cleanPhone)
    : [];
  const upcomingCount = myRegs.filter((r) => r.attendanceStatus !== 'CANCELLED').length;
  const completedCount = myRegs.filter((r) => r.attendanceStatus === 'PRESENT').length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);

    if (!name.trim()) {
      setProfileStatus({ type: 'error', text: 'Full name cannot be empty.' });
      return;
    }

    if (!bengaluruLocation.trim()) {
      setProfileStatus({ type: 'error', text: 'Please enter your location in Bengaluru.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setProfileStatus({ type: 'error', text: 'Please enter a valid email address or leave it blank.' });
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await updateVolunteerProfile({
        name: name.trim(),
        bengaluruLocation: bengaluruLocation.trim(),
        city: bengaluruLocation.trim(),
        gender: gender ? (gender as Gender) : undefined,
        email: cleanEmail,
        age: age.trim(),
        occupation: occupation.trim(),
        availability: availability.trim(),
        languages: languages.trim(),
        emergencyContact: emergencyContact.trim(),
        bio: bio.trim(),
      });
      if (res.success) {
        setProfileStatus({
          type: 'success',
          text: 'Your profile and extra details have been saved for future Seva visits.',
        });
        setTimeout(() => setProfileStatus(null), 4000);
      } else {
        setProfileStatus({ type: 'error', text: res.error || 'Failed to update profile.' });
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8">
      {/* Top Account Banner */}
      <div className="bg-[#45382F] text-white rounded-3xl p-6 sm:p-8 shadow-lg relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#C49A45] text-white flex items-center justify-center font-serif text-2xl sm:text-3xl font-bold shrink-0 border-2 border-white/80 shadow-md">
              {currentVolunteer.name ? currentVolunteer.name.charAt(0).toUpperCase() : 'V'}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-[#C49A45] bg-white/10 px-2.5 py-0.5 rounded-full">
                  My Volunteer Profile
                </span>
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#819B82]/30 text-emerald-100 border border-[#819B82]/40">
                  Verified Mobile
                </span>
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">
                {currentVolunteer.name}
              </h1>
              <p className="text-xs text-white/75 flex items-center gap-2 flex-wrap">
                {currentVolunteer.phone && <span>+91 {currentVolunteer.phone}</span>}
                {(currentVolunteer.bengaluruLocation || currentVolunteer.city) && (
                  <>
                    <span>•</span>
                    <span>
                      {currentVolunteer.bengaluruLocation || currentVolunteer.city}, Bengaluru
                    </span>
                  </>
                )}
                {currentVolunteer.email && (
                  <>
                    <span>•</span>
                    <span>{currentVolunteer.email}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={onNavigateToOpportunities}
              className="px-4 py-2.5 rounded-xl bg-[#C49A45] hover:bg-[#A57F32] text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Browse Opportunities</span>
            </button>
            <button
              onClick={onLogout}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Seva Impact Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-[#45382F]/10 shadow-xs">
          <span className="text-xs text-[#45382F]/60 block">Upcoming Shifts</span>
          <span className="font-serif text-2xl font-bold text-[#C49A45] tabular-nums mt-1 block">
            {upcomingCount}
          </span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#45382F]/10 shadow-xs">
          <span className="text-xs text-[#45382F]/60 block">Completed Sevas</span>
          <span className="font-serif text-2xl font-bold text-[#819B82] tabular-nums mt-1 block">
            {completedCount}
          </span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#45382F]/10 shadow-xs">
          <span className="text-xs text-[#45382F]/60 block">Bengaluru Area</span>
          <span className="font-semibold text-xs text-[#45382F] mt-2 block truncate">
            {currentVolunteer.bengaluruLocation || currentVolunteer.city || 'Bengaluru'}
          </span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#45382F]/10 shadow-xs flex flex-col justify-between">
          <span className="text-xs text-[#45382F]/60 block">My Seva Passes</span>
          <button
            onClick={onNavigateToRegistrations}
            className="text-xs font-semibold text-[#C49A45] hover:underline flex items-center gap-1 mt-1 cursor-pointer text-left"
          >
            <span>View Registrations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Profile & Extra Info Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Personal Details & Extra Info Form */}
        <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 border border-[#45382F]/15 shadow-sm space-y-6">
          <div className="border-b border-[#45382F]/10 pb-4">
            <h2 className="font-serif text-xl font-bold text-[#45382F] flex items-center gap-2">
              <User className="w-5 h-5 text-[#C49A45]" />
              <span>Volunteer Profile &amp; Extra Details</span>
            </h2>
            <p className="text-xs text-[#45382F]/70 mt-1">
              Enter and save your personal and extra volunteering information so it stays ready for future Seva visits.
            </p>
          </div>

          {profileStatus && (
            <div
              className={`p-3.5 rounded-2xl text-xs font-medium flex items-center gap-2 ${
                profileStatus.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {profileStatus.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{profileStatus.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-5">
            {/* Primary Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                  Verified Mobile Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                  <input
                    type="tel"
                    value={phone ? `+91 ${phone}` : ''}
                    disabled
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-neutral-100 border border-[#45382F]/10 text-[#45382F]/70 text-xs font-mono cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                  Location in Bengaluru <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                  <input
                    type="text"
                    value={bengaluruLocation}
                    onChange={(e) => setBengaluruLocation(e.target.value)}
                    required
                    placeholder="e.g. Indiranagar, Jayanagar"
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                  Volunteer Category / Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender | '')}
                  className="w-full px-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                >
                  <option value="">Select gender (optional)</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
            </div>

            {/* Extra Info Section */}
            <div className="pt-4 border-t border-[#45382F]/10 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C49A45]">
                  Additional Information (Saved for Future Use)
                </h3>
                <p className="text-[11px] text-[#45382F]/65 mt-0.5">
                  Optional details that help coordinators plan shifts, communication, and emergency support.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Age
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={3}
                    value={age}
                    onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    placeholder="e.g. 26"
                    className="w-full px-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Occupation / College / Organization
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                    <input
                      type="text"
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      placeholder="e.g. Software Engineer / Student"
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Preferred Seva Availability
                  </label>
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                  >
                    <option value="">Select availability</option>
                    <option value="Weekdays (Mon–Fri)">Weekdays (Mon–Fri)</option>
                    <option value="Weekends (Sat–Sun)">Weekends (Sat–Sun)</option>
                    <option value="All Days (Flexible)">All Days (Flexible)</option>
                    <option value="Special Seva Drives">Special Seva Drives</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Languages Spoken
                  </label>
                  <div className="relative">
                    <Languages className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                    <input
                      type="text"
                      value={languages}
                      onChange={(e) => setLanguages(e.target.value)}
                      placeholder="e.g. Kannada, English, Hindi"
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                    Emergency Contact (Name &amp; Phone)
                  </label>
                  <div className="relative">
                    <HeartHandshake className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                    <input
                      type="text"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="e.g. Ramesh - 98XXXXXXXX"
                      className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#45382F]/80 mb-1.5">
                  Extra Notes / Seva Experience
                </label>
                <div className="relative">
                  <FileText className="w-4 h-4 text-[#45382F]/40 absolute left-4 top-3.5" />
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Any previous volunteering experience, dietary/food-handling certifications, or notes for coordinators..."
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF7] border border-[#45382F]/20 text-[#45382F] text-xs focus:outline-hidden focus:ring-2 focus:ring-[#C49A45]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="px-6 py-3 bg-[#C49A45] hover:bg-[#A57F32] text-white text-xs font-semibold uppercase tracking-wider rounded-2xl shadow-sm transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingProfile ? 'Saving Details...' : 'Save Profile & Extra Info'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: Verification Status & Guidelines */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-[#45382F]/15 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold text-[#45382F] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#819B82]" />
                <span>Verification Status</span>
              </h3>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full font-semibold">
                Verified
              </span>
            </div>

            <div className="p-3.5 bg-[#FFFDF7] rounded-2xl border border-[#45382F]/10 text-xs space-y-2">
              <div className="flex items-center justify-between text-[#45382F]/70">
                <span>Sign-In Method:</span>
                <span className="font-semibold text-[#45382F]">4-Digit Human Code</span>
              </div>
              <div className="flex items-center justify-between text-[#45382F]/70">
                <span>Direct Re-Login:</span>
                <span className="font-semibold text-emerald-700">Enabled</span>
              </div>
              <div className="flex items-center justify-between text-[#45382F]/70">
                <span>Last Active:</span>
                <span className="font-medium text-[#45382F]">
                  {new Date(currentVolunteer.lastLoginAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#45382F]/65 leading-relaxed">
              Your number <strong>+91 {currentVolunteer.phone}</strong> is verified. Next time you sign in with this same number, you can enter directly without another code check. Using a different mobile number will ask for a 4-digit human verification code.
            </p>
          </div>

          <div className="bg-[#F5EEDC] rounded-3xl p-6 border border-[#C49A45]/30 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#45382F]">
              <Clock className="w-4 h-4 text-[#C49A45]" />
              <span>Seva Reporting Guidelines</span>
            </div>
            <ul className="space-y-1.5 text-[#45382F]/80 text-[11px] leading-relaxed">
              <li>• Arrive 15 minutes early at Kidwai Hospital Gate 2 Seva Counter.</li>
              <li>• Aprons, gloves, and hairnets are provided at the counter.</li>
              <li>• Carry your Seva Pass or registered mobile number for check-in.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
