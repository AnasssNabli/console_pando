'use client';

import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Mail, ArrowRight, Loader2 } from 'lucide-react';
import WhatsAppIcon from '@/components/ui/WhatsAppIcon';

interface OTPVerificationProps {
  type: 'email' | 'whatsapp';
  contact: string;
  onVerified: (otp: string) => void;
  onResend: () => void;
  onBack: () => void;
}

export default function OTPVerification({
  type,
  contact,
  onVerified,
  onResend,
  onBack,
}: OTPVerificationProps) {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isLoading, setIsLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Timer for resend
  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [resendTimer]);

  const handleChange = (index: number, value: string) => {
    if (value.length > 1) {
      value = value[0];
    }

    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all fields are filled
    if (newOtp.every((digit) => digit) && index === 5) {
      handleVerify(newOtp.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').slice(0, 6);
    
    if (!/^\d+$/.test(pastedData)) return;

    const newOtp = [...otp];
    for (let i = 0; i < pastedData.length; i++) {
      newOtp[i] = pastedData[i];
    }
    setOtp(newOtp);

    // Focus the last filled input or the first empty one
    const nextIndex = Math.min(pastedData.length, 5);
    inputRefs.current[nextIndex]?.focus();

    // Auto-verify if all 6 digits are pasted
    if (pastedData.length === 6) {
      handleVerify(pastedData);
    }
  };

  const handleVerify = async (otpCode: string) => {
    setIsLoading(true);
    
    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
      onVerified(otpCode);
    }, 1500);
  };

  const handleResend = () => {
    if (!canResend) return;
    
    setOtp(['', '', '', '', '', '']);
    setResendTimer(60);
    setCanResend(false);
    inputRefs.current[0]?.focus();
    onResend();
  };

  const maskContact = (contact: string) => {
    if (type === 'email') {
      const [username, domain] = contact.split('@');
      const maskedUsername = username.slice(0, 2) + '***' + username.slice(-1);
      return `${maskedUsername}@${domain}`;
    } else {
      return contact.slice(0, -4).replace(/\d/g, '*') + contact.slice(-4);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Back Button */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Header */}
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/20 rounded-full mb-4">
          {type === 'email' ? (
            <Mail className="w-8 h-8 text-primary" />
          ) : (
            <WhatsAppIcon className="w-8 h-8 text-primary" />
          )}
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Verify Your {type === 'email' ? 'Email' : 'WhatsApp'}</h2>
        <p className="text-gray-400">
          We've sent a 6-digit code to
        </p>
        <p className="font-semibold text-white mt-1">{maskContact(contact)}</p>
      </div>

      {/* OTP Input */}
      <div>
        <div className="flex gap-2 justify-center mb-4">
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => (inputRefs.current[index] = el)}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              className="w-12 h-14 text-center text-2xl font-bold bg-white/5 border-2 border-white/10 rounded-lg text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all outline-none disabled:opacity-50"
              disabled={isLoading}
            />
          ))}
        </div>

        {/* Resend Code */}
        <div className="text-center">
          {canResend ? (
            <button
              onClick={handleResend}
              className="text-primary hover:text-primary/80 font-medium transition-colors"
            >
              Resend Code
            </button>
          ) : (
            <p className="text-gray-500 text-sm">
              Resend code in{' '}
              <span className="font-semibold text-gray-400">{resendTimer}s</span>
            </p>
          )}
        </div>
      </div>

      {/* Verify Button */}
      <button
        onClick={() => handleVerify(otp.join(''))}
        disabled={isLoading || otp.some((digit) => !digit)}
        className="w-full bg-primary text-white py-3 rounded-lg font-semibold hover:bg-primary/90 transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-primary/50 hover:shadow-xl hover:shadow-primary/50 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            Verifying...
          </>
        ) : (
          <>
            Verify Code
            <ArrowRight className="w-5 h-5" />
          </>
        )}
      </button>

      {/* Help Text */}
      <div className="text-center text-sm text-gray-500">
        <p>
          Didn't receive the code?{' '}
          <button
            onClick={onBack}
            className="text-primary hover:text-primary/80 font-medium"
          >
            Change {type === 'email' ? 'email' : 'number'}
          </button>
        </p>
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}

