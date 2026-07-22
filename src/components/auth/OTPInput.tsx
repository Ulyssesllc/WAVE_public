import React, { useState, useRef, KeyboardEvent } from 'react';
import { ArrowRight, Mail } from 'lucide-react';

interface OTPInputProps {
  email: string;
  onVerify: (otp: string) => Promise<void>;
  onResend: () => void;
  onBack: () => void;
  error?: string;
  isLoading?: boolean;
}

export default function OTPInput({ email, onVerify, onResend, onBack, error, isLoading }: OTPInputProps) {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return;

    const newOtp = [...otp];
    newOtp[index] = value.substring(value.length - 1);
    setOtp(newOtp);

    // Auto-focus next
    if (value && index < 5 && inputRefs.current[index + 1]) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit if all filled
    if (value && index === 5 && newOtp.every(d => d !== '')) {
      onVerify(newOtp.join(''));
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      // Focus previous on backspace if current is empty
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').slice(0, 6).split('');
    if (pastedData.some(char => isNaN(Number(char)))) return;

    const newOtp = [...otp];
    pastedData.forEach((char, index) => {
      if (index < 6) newOtp[index] = char;
    });
    setOtp(newOtp);
    
    if (pastedData.length === 6) {
      onVerify(newOtp.join(''));
      inputRefs.current[5]?.focus();
    } else {
      inputRefs.current[pastedData.length]?.focus();
    }
  };

  return (
    <div className="w-full max-w-sm mx-auto space-y-8">
      <div className="text-center space-y-2">
        <div className="mx-auto w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center mb-6 border border-indigo-500/20">
          <Mail className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
        </div>
        <h2 className="text-2xl font-bold font-serif tracking-tight text-content2">Check your email</h2>
        <p className="text-sm text-content2/50">
          We sent a 6-digit verification code to<br/>
          <span className="text-content2 font-medium">{email}</span>
        </p>
      </div>

      <div className="space-y-6">
        <div 
          className="flex justify-center gap-2 sm:gap-3"
          onPaste={handlePaste}
        >
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => { if (el) inputRefs.current[index] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className={`w-12 h-14 text-center text-xl font-mono font-bold bg-surface4 border ${error ? 'border-red-500/50 focus:border-red-500' : 'border-content2/10 focus:border-indigo-500'} rounded-xl text-content2 outline-none transition-all placeholder-content2/30`}
              placeholder="-"
              disabled={isLoading}
            />
          ))}
        </div>

        {error && (
          <p className="text-red-500 dark:text-red-400 text-sm text-center font-medium animate-pulse">{error}</p>
        )}

        <button
          onClick={() => onVerify(otp.join(''))}
          disabled={otp.some(d => d === '') || isLoading}
          className="w-full h-12 flex items-center justify-center space-x-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white font-medium rounded-xl transition-colors shadow-lg shadow-indigo-600/20"
        >
          <span>{isLoading ? 'Verifying...' : 'Verify Code'}</span>
          {!isLoading && <ArrowRight className="w-4 h-4" />}
        </button>

        <div className="flex flex-col items-center space-y-4 pt-4 border-t border-content2/5">
          <button 
            onClick={onResend}
            disabled={isLoading}
            className="text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 font-medium transition-colors"
          >
            Didn't receive a code? Resend
          </button>
          
          <button 
            onClick={onBack}
            className="text-sm text-content2/40 hover:text-content2 transition-colors"
          >
            Use a different email address
          </button>
        </div>
      </div>
    </div>
  );
}
