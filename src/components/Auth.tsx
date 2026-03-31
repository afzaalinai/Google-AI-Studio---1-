import React, { useState } from 'react';
import { auth, googleProvider } from '../firebase';
import { signInWithPopup } from 'firebase/auth';
import { LogIn, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';

export default function Auth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      console.error('Login error:', err);
      if (err.code === 'auth/popup-blocked') {
        setError('The sign-in popup was blocked by your browser. Please allow popups for this site or click the "Open in new tab" button at the top right of the preview to sign in.');
      } else if (err.code === 'auth/cancelled-popup-request') {
        setError('The sign-in process was cancelled. Please try again.');
      } else {
        setError(err.message || 'Failed to sign in with Google');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden border border-[#141414]/5"
      >
        <div className="p-12 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-[#141414] text-white rounded-2xl mb-8 shadow-xl">
            <ShieldCheck size={40} />
          </div>
          <h1 className="text-4xl font-bold italic serif mb-4">Seven Hands</h1>
          <p className="text-[#141414]/60 mb-12">
            Professional Amazon Consultancy Task Management System. Sign in to manage your team and track performance.
          </p>

          {error && (
            <div className="bg-red-50 text-red-500 p-4 rounded-xl mb-8 text-sm font-medium">
              {error}
            </div>
          )}

          <button
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className={`
              w-full flex items-center justify-center gap-4 p-4 rounded-2xl font-bold transition-all
              ${isLoading 
                ? 'bg-[#141414]/10 text-[#141414]/20 cursor-not-allowed' 
                : 'bg-[#141414] text-white hover:bg-[#141414]/90 shadow-lg hover:shadow-xl active:scale-95'}
            `}
          >
            {isLoading ? (
              <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <LogIn size={20} />
                <span>Sign in with Google</span>
              </>
            )}
          </button>
        </div>
        
        <div className="bg-[#141414]/5 p-6 text-center">
          <p className="text-xs text-[#141414]/40 uppercase tracking-widest font-bold">
            Secure Enterprise Access Only
          </p>
        </div>
      </motion.div>
    </div>
  );
}
