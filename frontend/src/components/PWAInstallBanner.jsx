import React, { useState } from 'react';
import { usePWA } from '../context/PWAContext.jsx';
import { useTranslation } from 'react-i18next';
import { Download, X, Smartphone, Monitor, Share2, PlusSquare, Sparkles, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function PWAInstallBanner() {
  const { isInstallable, isInstalled, isIOS, showInstallBanner, promptInstall, dismissPrompt } = usePWA();
  const { i18n } = useTranslation();
  const [showIOSModal, setShowIOSModal] = useState(false);

  // If already installed or neither installable nor iOS, render nothing
  if (isInstalled) return null;

  return (
    <>
      {/* Floating Bottom Install Banner */}
      <AnimatePresence>
        {showInstallBanner && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-40"
          >
            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 rounded-3xl shadow-2xl border border-clay-200 dark:border-slate-800 flex items-center justify-between gap-3 text-left">
              {/* App Icon */}
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-clay-500 to-amber-500 flex items-center justify-center text-white flex-shrink-0 shadow-md shadow-clay-500/30">
                <Download className="w-6 h-6 animate-bounce" />
              </div>

              {/* Text Info */}
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm leading-tight truncate">
                  {i18n.language === 'bn' ? 'মাটির ব্যাংক অ্যাপ ইন্সটল করুন' : 'Install Matir Bank App'}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {i18n.language === 'bn'
                    ? 'সহজ ও দ্রুত ব্যবহারের জন্য ডিভাইসে অ্যাপ হিসেবে যুক্ত করুন।'
                    : 'Install as native app on Mobile or Desktop for quick access.'}
                </p>
              </div>

              {/* Buttons */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {isIOS ? (
                  <button
                    onClick={() => setShowIOSModal(true)}
                    className="px-3.5 py-2 bg-clay-500 hover:bg-clay-600 text-white font-bold text-xs rounded-xl shadow-sm transition active:scale-95"
                  >
                    {i18n.language === 'bn' ? 'কীভাবে?' : 'How?'}
                  </button>
                ) : (
                  <button
                    onClick={promptInstall}
                    className="px-3.5 py-2 bg-clay-500 hover:bg-clay-600 text-white font-bold text-xs rounded-xl shadow-sm transition active:scale-95 flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{i18n.language === 'bn' ? 'ইন্সটল' : 'Install'}</span>
                  </button>
                )}

                <button
                  onClick={dismissPrompt}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* iOS Safari "Add to Home Screen" Instructions Modal */}
      <AnimatePresence>
        {showIOSModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-left space-y-4"
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 rounded-2xl bg-clay-50 dark:bg-clay-950/60 text-clay-600">
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      {i18n.language === 'bn' ? 'iOS-এ অ্যাপ যোগ করার নিয়ম' : 'Add to iOS Home Screen'}
                    </h3>
                    <p className="text-xs text-slate-400">Apple iPhone / iPad</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowIOSModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="w-6 h-6 rounded-full bg-clay-500 text-white font-bold flex items-center justify-center flex-shrink-0">
                    1
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {i18n.language === 'bn' ? 'Safari ব্রাউজারে Share বাটনে চাপুন' : 'Tap the Share icon in Safari'}
                    </p>
                    <p className="text-slate-400 flex items-center gap-1">
                      <Share2 className="w-3.5 h-3.5 text-clay-500" />
                      {i18n.language === 'bn' ? 'স্ক্রিনের নিচে বা উপরে শেয়ার আইকন পাবেন' : 'Bottom or top toolbar'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="w-6 h-6 rounded-full bg-clay-500 text-white font-bold flex items-center justify-center flex-shrink-0">
                    2
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {i18n.language === 'bn' ? '"Add to Home Screen" অপশন বেছে নিন' : 'Select "Add to Home Screen"'}
                    </p>
                    <p className="text-slate-400 flex items-center gap-1">
                      <PlusSquare className="w-3.5 h-3.5 text-clay-500" />
                      {i18n.language === 'bn' ? 'মেনু স্ক্রল করে Add to Home Screen ক্লিক করুন' : 'Scroll down in share sheet'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                  <span className="w-6 h-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center flex-shrink-0">
                    3
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {i18n.language === 'bn' ? 'উপরে "Add" চাপলেই অ্যাপ তৈরি হয়ে যাবে' : 'Tap "Add" in top right corner'}
                    </p>
                    <p className="text-slate-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      {i18n.language === 'bn' ? 'হোম স্ক্রিনে সরাসরি অ্যাপের মতো চালু হবে' : 'Launches as full app on device'}
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  setShowIOSModal(false);
                  dismissPrompt();
                }}
                className="w-full py-2.5 bg-clay-500 hover:bg-clay-600 text-white font-bold text-xs rounded-xl shadow transition"
              >
                {i18n.language === 'bn' ? 'বুঝেছি' : 'Got it'}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
