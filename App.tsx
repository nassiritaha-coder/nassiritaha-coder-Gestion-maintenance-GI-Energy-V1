
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Site, MaintenanceJob, MonitoringLink, AppUser, UserRole } from './types';
import { storageService } from './services/storageService';
import { generateProfessionalBackground } from './services/geminiService';
import { DashboardIcon, SiteIcon, CalendarIcon, ChevronLeft, TrashIcon, SettingsIcon, ClipboardIcon, FileTextIcon, BrandBurstLogo, TerminalIcon, SunIcon, MoonIcon, AlarmClockIcon, BellIcon, RadioIcon, PlusIcon, CheckIcon, ZapIcon, ImageIcon, DownloadIcon, ShieldCheckIcon, ShareIcon, InfoIcon } from './components/Icons';
import { PREDEFINED_MARJANE_SITES } from './constants';
import { translations, Language } from './translations';
import MaintenanceForm from './components/MaintenanceForm';
import PlanningView from './components/PlanningView';
import ReportsView from './components/ReportsView';
import MonitoringView from './components/MonitoringView';
import DeveloperView from './components/DeveloperView';
import Login from './components/Login';
import { logger } from './services/loggingService';
import QRCode from 'qrcode';

const App: React.FC = () => {
  const [isAuthorized, setIsAuthorized] = useState<boolean>(() => sessionStorage.getItem('isAuthorized') === 'true');
  const [userRole, setUserRole] = useState<UserRole>(() => (sessionStorage.getItem('userRole') as UserRole) || 'viewer');
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem('app_lang') as Language) || 'fr');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const stored = localStorage.getItem('app_theme');
    return stored ? stored === 'dark' : true; 
  });
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [sites, setSites] = useState<Site[]>([]);
  const [jobs, setJobs] = useState<MaintenanceJob[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [appLogo, setAppLogo] = useState<string | null>(null);
  const [dashboardBg, setDashboardBg] = useState<string>(() => localStorage.getItem('app_dashboard_bg') || "https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?auto=format&fit=crop&q=80&w=1400");
  const [generatingBg, setGeneratingBg] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'idle'>('idle');
  const [now, setNow] = useState(new Date());

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  const [showSettingsPinModal, setShowSettingsPinModal] = useState(false);
  const [settingsPinInput, setSettingsPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const t = (key: keyof typeof translations['fr']) => translations[lang][key] || key;

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    const checkStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
    setIsStandalone(checkStandalone);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallPWA = async () => {
    if (!deferredPrompt) {
      alert("Note : Pour installer l'app, vous devez d'abord sortir d'AI Studio en cliquant sur l'icône 'Open in new tab' en haut à droite.");
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setDeferredPrompt(null);
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    localStorage.setItem('app_lang', lang);
  }, [lang]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('app_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('app_theme', 'light');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (isAuthorized) {
      try {
        let storedSites = storageService.getSites();
        if (storedSites.length === 0) {
          storedSites = PREDEFINED_MARJANE_SITES.map(s => ({ ...s, intervenants: [], updatedAt: Date.now() }));
          storageService.saveSites(storedSites);
        }
        setSites(storedSites);
        setJobs(storageService.getJobs());
        setAppLogo(storageService.getLogo());
      } catch (err) { logger.error('Init error', err); }
    }
  }, [isAuthorized]);

  const handleUpdateJob = (updatedJob: MaintenanceJob) => {
    if (userRole === 'viewer') return;
    setSaveStatus('saving');
    setJobs(prev => {
      const next = prev.map(j => j.id === updatedJob.id ? { ...updatedJob, updatedAt: Date.now() } : j);
      storageService.saveJobs(next);
      return next;
    });
    setTimeout(() => setSaveStatus('saved'), 1200);
    setTimeout(() => setSaveStatus('idle'), 3000);
  };

  const generateNewBg = async () => {
    if (userRole !== 'admin') return;
    setGeneratingBg(true);
    const result = await generateProfessionalBackground();
    if (result) {
      setDashboardBg(result);
      localStorage.setItem('app_dashboard_bg', result);
    }
    setGeneratingBg(false);
  };

  const scheduleJob = useCallback((siteId: string, date: string) => {
    if (userRole === 'viewer') return {} as MaintenanceJob;
    const site = sites.find(s => s.id === siteId);
    const newJob: MaintenanceJob = {
      id: Date.now().toString(), siteId, date, technicians: site?.intervenants || [],
      checklist: JSON.parse(JSON.stringify(site?.defaultChecklist || storageService.getChecklist())),
      photos: [], status: 'planned', updatedAt: Date.now()
    };
    setJobs(prev => { const next = [...prev, newJob]; storageService.saveJobs(next); return next; });
    return newJob;
  }, [sites, userRole]);

  const startJob = (jobId: string) => { setActiveJobId(jobId); setCurrentView('job'); };

  const handleNavigate = (view: View) => {
    if (view === 'settings' && userRole === 'admin') {
      setShowSettingsPinModal(true);
      setSettingsPinInput('');
      setPinError(false);
    } else {
      setCurrentView(view);
    }
  };

  const verifySettingsPin = () => {
    const adminPin = storageService.getPassword();
    if (settingsPinInput === adminPin) {
      setCurrentView('settings');
      setShowSettingsPinModal(false);
    } else {
      setPinError(true);
      setSettingsPinInput('');
    }
  };

  const navigationItems = [
    ['dashboard', DashboardIcon, 'dashboard'],
    ['sites', SiteIcon, 'sites'],
    ['planning', CalendarIcon, 'planning'],
    ['reports', FileTextIcon, 'reports'],
  ];
  
  if (userRole === 'admin') {
    navigationItems.push(['settings', SettingsIcon, 'settings']);
  }

  if (!isAuthorized) return <Login onLoginSuccess={() => {
    setIsAuthorized(true);
    setUserRole((sessionStorage.getItem('userRole') as UserRole) || 'viewer');
  }} />;

  if (currentView === 'job' && activeJobId) {
    const job = jobs.find(j => j.id === activeJobId);
    const site = sites.find(s => s.id === job?.siteId);
    if (job && site) return (
      <MaintenanceForm 
        job={job} site={site} companyLogo={appLogo}
        onUpdate={handleUpdateJob} 
        onUpdateSite={(s) => setSites(prev => prev.map(it => it.id === s.id ? s : it))}
        onUpdateCompanyLogo={(l) => { setAppLogo(l); storageService.setLogo(l); }}
        saveStatus={saveStatus} onBack={() => setCurrentView('dashboard')} lang={lang} 
      />
    );
  }

  return (
    <div className={`flex flex-col h-full transition-colors duration-500 bg-slate-100 dark:bg-[#050810] ${lang === 'ar' ? 'font-arabic' : ''}`}>
      <header className="bg-white dark:bg-[#0d1526] border-b border-slate-200 dark:border-white/5 px-6 py-4 flex items-center justify-between z-30 shadow-sm shrink-0">
        <div className="flex items-center gap-2">
          {appLogo ? <img src={appLogo} alt="Logo" className="w-auto h-10 object-contain" /> : <BrandBurstLogo className="w-32 h-8 text-slate-900 dark:text-white" />}
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setIsDarkMode(!isDarkMode)} className="w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 dark:bg-[#1a2333] border border-slate-200 dark:border-white/5 shadow-sm">
            {isDarkMode ? <SunIcon className="w-5 h-5 text-yellow-500" /> : <MoonIcon className="w-5 h-5 text-slate-600" />}
          </button>
          <button onClick={() => { sessionStorage.clear(); window.location.reload(); }} className="px-6 py-2 rounded-xl bg-[#e35617] text-white font-black text-[10px] uppercase tracking-widest shadow-lg active:scale-95">{t('logout')}</button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 flex flex-col bg-transparent">
        {currentView === 'dashboard' && (
          <div className="flex flex-col gap-6 animate-in fade-in duration-700 flex-1 pb-10">
            <section className="relative h-[300px] sm:h-[380px] shrink-0 rounded-[42px] overflow-hidden shadow-2xl group">
              <img src={dashboardBg} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" alt="Dashboard Background" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 dark:from-[#050810] via-transparent to-transparent"></div>
              
              {userRole === 'admin' && (
                <button onClick={generateNewBg} disabled={generatingBg} className="absolute top-6 right-6 p-4 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl text-white active:scale-90 transition-all group/btn">
                  {generatingBg ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <ZapIcon className="w-5 h-5 group-hover/btn:text-orange-500" />}
                </button>
              )}

              <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-center">
                <div>
                  <h1 className="text-white text-4xl md:text-5xl font-black uppercase tracking-tighter drop-shadow-2xl">GI MAINT</h1>
                  <p className="text-orange-500 text-[10px] font-black uppercase tracking-[0.4em] mt-2 drop-shadow-lg">Intelligence Systèmes</p>
                </div>
              </div>
            </section>

            <section className="grid grid-cols-2 gap-4">
              <div className="bg-white dark:bg-[#0d1526] p-7 rounded-[38px] border border-slate-200 dark:border-white/5 shadow-md">
                <div className="text-4xl font-black text-slate-900 dark:text-white mb-1">{sites.length}</div>
                <div className="text-[10px] text-slate-400 dark:text-white/40 font-black uppercase tracking-[0.2em]">{t('activeSites')}</div>
              </div>
              <div className="bg-white dark:bg-[#0d1526] p-7 rounded-[38px] border border-slate-200 dark:border-white/5 shadow-md">
                <div className="text-4xl font-black text-[#e35617] mb-1">{jobs.filter(j => j.status === 'completed').length}</div>
                <div className="text-[10px] text-slate-400 dark:text-white/40 font-black uppercase tracking-[0.2em]">{t('completedVisits')}</div>
              </div>
            </section>
          </div>
        )}

        {currentView === 'sites' && (
          <div className="space-y-6 flex-1">
            <input type="text" placeholder={t('searchSite')} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-white/5 rounded-[28px] px-8 py-5 font-bold outline-none text-slate-900 dark:text-white shadow-sm" />
            <div className="space-y-4">
              {sites.filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase())).map(site => (
                <div key={site.id} onClick={() => { setSelectedSiteId(site.id); setCurrentView('site-detail'); }} className="bg-white dark:bg-[#0d1526] rounded-[32px] shadow-sm border border-slate-200 dark:border-white/5 flex items-center justify-between p-6 active:scale-[0.98] transition-all">
                  <div className="min-w-0">
                    <h3 className="font-black text-slate-900 dark:text-white text-lg tracking-tight">{site.name}</h3>
                    <p className="text-[10px] text-slate-400 dark:text-white/30 uppercase font-bold tracking-widest mt-0.5">{site.capacitykWp} kWp • {site.address}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {currentView === 'planning' && <PlanningView sites={sites} jobs={jobs} onScheduleJob={scheduleJob} onSelectJob={startJob} onUpdateJob={handleUpdateJob} lang={lang} />}
        {currentView === 'reports' && <ReportsView sites={sites} jobs={jobs} onDeleteJob={(id) => { if(userRole === 'admin') setJobs(prev => prev.filter(j => j.id !== id)); }} lang={lang} />}
        {currentView === 'settings' && userRole === 'admin' && (
          <SettingsView 
            logo={appLogo} onLogoUpdate={(l) => { setAppLogo(l); storageService.setLogo(l); }} 
            lang={lang} onLangChange={setLang} onOpenTerminal={() => setCurrentView('developer')}
            installPrompt={deferredPrompt} onInstall={handleInstallPWA} isStandalone={isStandalone}
          />
        )}
        {currentView === 'site-detail' && selectedSiteId && (
          <SiteDetailView 
            site={sites.find(s => s.id === selectedSiteId)!} 
            jobs={jobs} onBack={() => setCurrentView('sites')} 
            onSchedule={scheduleJob} onSelectJob={startJob} lang={lang} userRole={userRole}
          />
        )}
        {currentView === 'developer' && userRole === 'admin' && (
          <DeveloperView onBack={() => handleNavigate('settings')} onUpdateSites={setSites} lang={lang} />
        )}
      </main>

      {showSettingsPinModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-lg z-[200] flex items-center justify-center p-6 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-[#0d1526] w-full max-w-sm rounded-[40px] p-10 shadow-2xl border border-white/10 flex flex-col items-center">
            <ShieldCheckIcon className="w-10 h-10 text-orange-500 mb-8" />
            <h3 className="text-xl font-black text-black dark:text-white uppercase tracking-tight text-center mb-2">{t('confirmPin')}</h3>
            <input 
              type="password" maxLength={4} autoFocus value={settingsPinInput}
              onChange={(e) => { setSettingsPinInput(e.target.value.replace(/\D/g, '')); setPinError(false); }}
              onKeyDown={(e) => e.key === 'Enter' && verifySettingsPin()}
              className={`w-full bg-slate-50 dark:bg-white/5 border-2 ${pinError ? 'border-red-500' : 'border-black/5 dark:border-white/5'} rounded-3xl p-6 text-4xl font-black text-center tracking-[0.6em] text-black dark:text-white outline-none mb-6`}
              placeholder="••••"
            />
            {pinError && <p className="text-[10px] font-bold text-red-500 uppercase mb-6">{t('incorrectPin')}</p>}
            <div className="grid grid-cols-2 gap-4 w-full">
              <button onClick={() => setShowSettingsPinModal(false)} className="py-5 bg-slate-100 dark:bg-white/5 text-black/40 dark:text-white/40 rounded-2xl text-[10px] font-black uppercase tracking-widest">{t('cancel')}</button>
              <button onClick={verifySettingsPin} className="py-5 bg-[#e35617] text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl">{t('confirmPin')}</button>
            </div>
          </div>
        </div>
      )}

      <nav className="bg-white dark:bg-[#0d1526] border-t border-slate-200 dark:border-white/5 flex justify-around safe-bottom shrink-0 shadow-2xl z-40">
        {navigationItems.map(([v, Icon, label]) => (
          <button 
            key={v as string} onClick={() => handleNavigate(v as any)} 
            className={`py-4 flex-1 flex flex-col items-center gap-1.5 transition-all ${currentView === v ? 'text-[#e35617]' : 'text-slate-400 dark:text-white/20'}`}
          >
            <Icon className={`w-6 h-6 ${currentView === v ? 'scale-110' : ''}`} />
            <span className="text-[9px] font-black uppercase tracking-[0.15em]">{t(label as any)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
};

const SettingsView: React.FC<{
  logo: string | null;
  onLogoUpdate: (logo: string) => void;
  lang: Language;
  onLangChange: (lang: Language) => void;
  onOpenTerminal: () => void;
  installPrompt: any;
  onInstall: () => void;
  isStandalone: boolean;
}> = ({ logo, onLogoUpdate, lang, onLangChange, onOpenTerminal, installPrompt, onInstall, isStandalone }) => {
  const t = (key: keyof typeof translations['fr']) => translations[lang][key] || key;
  const [showAPKCenter, setShowAPKCenter] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);

  const getCleanPreviewUrl = () => {
    // Si on est dans AI Studio, on essaie de détecter le domaine goog.
    // Sinon on prend l'URL actuelle.
    const url = window.location.href;
    return url;
  };

  useEffect(() => {
    if (showAPKCenter) {
      QRCode.toDataURL(getCleanPreviewUrl(), { width: 400, margin: 2, color: { dark: '#e35617', light: '#ffffff' } })
        .then(url => setQrCodeUrl(url))
        .catch(err => console.error(err));
    }
  }, [showAPKCenter]);

  const copyUrl = () => {
    navigator.clipboard.writeText(getCleanPreviewUrl());
    alert("URL copiée !");
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="px-1">
        <h2 className="text-2xl font-black text-black dark:text-white uppercase tracking-tight">{t('settings')}</h2>
        <p className="text-[10px] text-black/40 dark:text-white/40 font-bold uppercase tracking-widest mt-1">Configuration Système</p>
      </div>

      <section className="bg-white dark:bg-[#0d1526] rounded-[38px] p-8 border border-slate-200 dark:border-white/5 shadow-sm space-y-8">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-black uppercase text-black/30 dark:text-white/30 tracking-widest">{t('language')}</p>
          <div className="flex gap-2">
            {(['fr', 'en', 'ar'] as const).map(l => (
              <button key={l} onClick={() => onLangChange(l)} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase border transition-all ${lang === l ? 'bg-[#e35617] text-white' : 'bg-slate-50 dark:bg-white/5 text-black/40 dark:text-white/20'}`}>{l}</button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <p className="text-[10px] font-black uppercase text-black/30 dark:text-white/30 tracking-widest">Installation Mobile</p>
          
          <button 
            onClick={onInstall} 
            className={`w-full py-5 rounded-2xl flex items-center justify-center gap-3 text-[11px] font-black uppercase tracking-widest transition-all ${installPrompt ? 'bg-[#e35617] text-white shadow-xl' : 'bg-slate-100 dark:bg-white/5 text-black/10 dark:text-white/10'}`}
          >
            <DownloadIcon className="w-5 h-5" /> 
            {installPrompt ? 'Installer l\'app (PWA)' : 'Déjà Installé'}
          </button>
          
          <button 
            onClick={() => setShowAPKCenter(true)}
            className="w-full py-4 border-2 border-dashed border-orange-500 text-orange-500 rounded-2xl text-[10px] font-black uppercase tracking-widest active:scale-95"
          >
            Assistant : Installation Téléphone
          </button>
        </div>
      </section>

      {showAPKCenter && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[300] p-8 flex flex-col items-center justify-center text-center animate-in fade-in overflow-y-auto no-scrollbar">
          <h3 className="text-2xl font-black text-white uppercase mb-4 tracking-tighter">Assistant Mobile GI-MAINT</h3>
          
          <div className="bg-white/5 p-6 rounded-[32px] text-left text-[11px] font-medium text-white/80 space-y-6 max-w-sm mb-6 border border-white/5">
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center shrink-0 font-black text-black">1</div>
              <p>Dans AI Studio, cherchez l'icône <strong>"Open in new tab"</strong> (en haut à droite, une flèche sortant d'un carré).</p>
            </div>
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center shrink-0 font-black text-black">2</div>
              <div>
                <p className="mb-3">Une fois sur le nouvel onglet, scannez ce QR Code ou copiez l'URL pour l'envoyer sur votre téléphone :</p>
                {qrCodeUrl && (
                  <div className="bg-white p-4 rounded-2xl mb-4 inline-block shadow-2xl">
                    <img src={qrCodeUrl} alt="QR Code" className="w-48 h-48" />
                  </div>
                )}
                <button onClick={copyUrl} className="w-full bg-white/10 px-4 py-3 rounded-xl border border-white/10 text-[9px] font-black uppercase tracking-widest active:scale-95">Copier l'URL</button>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center shrink-0 font-black text-black">3</div>
              <p>Sur votre téléphone, cliquez sur <strong>"Ajouter à l'écran d'accueil"</strong> pour l'avoir en APK.</p>
            </div>
          </div>

          <button onClick={() => setShowAPKCenter(false)} className="w-full max-w-sm py-5 bg-white text-black rounded-2xl text-[11px] font-black uppercase tracking-widest">Fermer l'assistant</button>
        </div>
      )}

      <div className="bg-slate-900 dark:bg-orange-600 p-8 rounded-[42px] text-white space-y-4 shadow-2xl">
          <h3 className="text-lg font-black uppercase tracking-tight">Zone d'Administration</h3>
          <button onClick={onOpenTerminal} className="w-full py-5 bg-white text-black rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl active:scale-95">Consulter le Terminal</button>
      </div>
    </div>
  );
};

const SiteDetailView: React.FC<{
  site: Site; jobs: MaintenanceJob[]; onBack: () => void;
  onSchedule: (siteId: string, date: string) => void;
  onSelectJob: (jobId: string) => void;
  lang: Language; userRole: UserRole;
}> = ({ site, jobs, onBack, onSchedule, onSelectJob, lang, userRole }) => {
  const siteJobs = jobs.filter(j => j.siteId === site.id).sort((a,b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6 animate-in slide-in-from-right duration-500">
      <header className="flex items-center gap-4">
        <button onClick={onBack} className="p-3 bg-white dark:bg-[#0d1526] rounded-2xl border border-black/5 dark:border-white/5 active:scale-90"><ChevronLeft className="w-5 h-5 dark:text-white" /></button>
        <div>
          <h2 className="text-2xl font-black text-black dark:text-white uppercase tracking-tight">{site.name}</h2>
          <p className="text-[10px] text-[#e35617] font-black uppercase tracking-[0.2em]">{site.capacitykWp} kWp • {site.address}</p>
        </div>
      </header>

      <div className="space-y-3">
        {siteJobs.map(job => (
          <div key={job.id} onClick={() => onSelectJob(job.id)} className="bg-white dark:bg-[#0d1526] p-5 rounded-[28px] border border-black/5 dark:border-white/5 flex items-center justify-between active:scale-[0.98] transition-all shadow-sm">
             <div>
               <p className="text-sm font-black text-black dark:text-white uppercase">{job.date}</p>
               <p className="text-[8px] text-black/30 dark:text-white/30 font-bold uppercase tracking-widest mt-0.5">{job.status === 'completed' ? 'Terminé' : 'En attente'}</p>
             </div>
             <ChevronLeft className="w-4 h-4 rotate-180 text-black/20" />
          </div>
        ))}
      </div>
    </div>
  );
};

export default App;
