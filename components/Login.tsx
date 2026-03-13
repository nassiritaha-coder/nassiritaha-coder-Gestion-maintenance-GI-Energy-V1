
import React, { useState, useEffect } from 'react';
import { storageService } from '../services/storageService';
import { BrandBurstLogo } from './Icons';
import { translations, Language } from '../translations';
import { AppUser } from '../types';

interface Props {
  onLoginSuccess: () => void;
}

const Login: React.FC<Props> = ({ onLoginSuccess }) => {
  const [password, setPassword] = useState('');
  const [isSetup, setIsSetup] = useState(false);
  const [error, setError] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem('app_lang') as Language) || 'fr');

  const t = (key: keyof typeof translations['fr']) => translations[lang][key] || key;

  useEffect(() => {
    const existingPwd = storageService.getPassword();
    setIsSetup(!existingPwd);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSetup) {
      if (password.length < 4) return;
      storageService.setPassword(password);
      sessionStorage.setItem('isAuthorized', 'true');
      sessionStorage.setItem('userRole', 'admin');
      onLoginSuccess();
    } else {
      // Check admin password
      const adminPwd = storageService.getPassword();
      if (password === adminPwd) {
        sessionStorage.setItem('isAuthorized', 'true');
        sessionStorage.setItem('userRole', 'admin');
        onLoginSuccess();
        return;
      }

      // Check secondary users
      const users = storageService.getUsers();
      const matchedUser = users.find(u => u.pin === password);
      if (matchedUser) {
        sessionStorage.setItem('isAuthorized', 'true');
        sessionStorage.setItem('userRole', matchedUser.role);
        sessionStorage.setItem('userName', matchedUser.name);
        onLoginSuccess();
      } else {
        setError(lang === 'ar' ? 'رمز خاطئ' : 'Incorrect Code');
      }
    }
  };

  return (
    <div className={`min-h-screen relative flex flex-col items-center justify-center p-6 ${lang === 'ar' ? 'font-arabic' : ''}`}>
      <div className="absolute inset-0 z-0">
        <img src="https://images.unsplash.com/photo-1624397648246-3a5dfbd34e9e?auto=format&fit=crop&q=80&w=1200" className="w-full h-full object-cover" alt="PV" />
        <div className="absolute inset-0 bg-[#0a0f1d]/90 backdrop-blur-[5px]"></div>
      </div>

      <div className="w-full max-w-md bg-[#0d1526] dark:bg-[#0d1526] rounded-[56px] p-10 shadow-[0_30px_60px_rgba(0,0,0,0.6)] z-10 relative border border-white/5 overflow-hidden">
        <div className="flex justify-center gap-3 mb-10">
          {(['fr', 'en', 'ar'] as const).map(l => (
            <button 
              key={l} 
              onClick={() => { setLang(l); localStorage.setItem('app_lang', l); }} 
              className={`px-4 py-1.5 text-[10px] font-black rounded-xl border transition-all ${lang === l ? 'bg-orange-500 text-white border-orange-500 shadow-lg shadow-orange-500/20' : 'bg-white/5 text-white/30 border-white/5'}`}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="flex flex-col items-center mb-10">
          <div className="w-full flex justify-center">
            <BrandBurstLogo className="w-[300px] h-auto text-white transition-transform duration-500" />
          </div>
          <div className="h-[2px] w-12 bg-orange-500/40 rounded-full mt-10 mb-4"></div>
          <p className="text-white/30 text-[9px] font-black uppercase tracking-[0.5em] text-center">
            {t('loginSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-10">
          <div className="space-y-4">
            <label className="text-[11px] font-black text-white/50 uppercase tracking-[0.2em] block ml-2">
              {t('accessCode')}
            </label>
            <div className="relative group">
              <input 
                type={showPwd ? 'text' : 'password'} 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                className="w-full bg-white/5 border-2 border-white/10 rounded-[28px] px-8 py-6 text-white text-3xl font-black outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500/50 transition-all text-center tracking-[0.4em]" 
                placeholder="••••" 
                autoFocus 
              />
              <button 
                type="button" 
                onClick={() => setShowPwd(!showPwd)} 
                className={`absolute ${lang === 'ar' ? 'left-8' : 'right-8'} top-1/2 -translate-y-1/2 text-orange-500 font-black text-[11px] uppercase tracking-widest hover:text-orange-600`}
              >
                {showPwd ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          
          {error && (
            <div className="bg-red-500/10 text-red-500 border border-red-500/20 p-5 rounded-2xl text-[11px] font-black text-center uppercase tracking-widest animate-in shake duration-300">
              {error}
            </div>
          )}
          
          <button type="submit" className="w-full bg-[#e35617] hover:bg-[#f97316] text-white font-black py-7 rounded-[32px] shadow-2xl uppercase text-[14px] tracking-[0.25em] active:scale-[0.98] transition-all border border-white/10">
            {t('enter')}
          </button>
        </form>
      </div>

      <div className="mt-16 z-10 text-center">
        <p className="text-[10px] text-white/10 font-black uppercase tracking-[0.6em] mb-2">GI ENERGY MAINTENANCE ECOSYSTEM</p>
        <p className="text-[8px] text-white/5 font-bold uppercase tracking-[0.3em]">SECURE ACCESS GATEWAY — v1.0.5</p>
      </div>
    </div>
  );
};

export default Login;
