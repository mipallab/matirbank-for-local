import React from 'react';
import Navbar from './Navbar.jsx';
import { useTranslation } from 'react-i18next';

export default function Layout({ children }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <Navbar />
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
        {children}
      </main>
      <footer className="py-6 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-xs text-slate-400 dark:text-slate-500">
        © {new Date().getFullYear()} {t('nav.brandTitle')} {t('nav.brandSubtitle')}
      </footer>
    </div>
  );
}
