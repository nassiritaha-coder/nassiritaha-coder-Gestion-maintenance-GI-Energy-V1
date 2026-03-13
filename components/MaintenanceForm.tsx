
import React, { useState, useRef, useMemo, useEffect } from 'react';
import { MaintenanceJob, Site, MaintenancePhoto, ChecklistItem } from '../types';
import { CameraIcon, ChevronLeft, TrashIcon, FileTextIcon, RadioIcon, ImageIcon, SaveIcon, BrandBurstLogo, CheckIcon, ClipboardIcon, PlusIcon, EditIcon, ShareIcon, WhatsAppIcon, MailIcon, ZapIcon } from './Icons';
import { transcribeAudio } from '../services/geminiService';
import { dbService } from '../services/dbService';
import { exportService } from '../services/exportService';
import { translations, Language } from '../translations';
import AIPhotoEditor from './AIPhotoEditor';

interface Props {
  job: MaintenanceJob;
  site: Site;
  companyLogo?: string | null;
  onUpdate: (job: MaintenanceJob) => void;
  onUpdateSite: (site: Site) => void;
  onUpdateCompanyLogo: (logo: string) => void;
  onBack: () => void;
  saveStatus?: 'saved' | 'saving' | 'idle';
  lang: Language;
}

const MaintenanceForm: React.FC<Props> = ({ job, site, companyLogo, onUpdate, onUpdateSite, onUpdateCompanyLogo, onBack, saveStatus = 'idle', lang }) => {
  const [activeTab, setActiveTab] = useState<'checklist' | 'photos' | 'summary'>('checklist');
  const [processing, setProcessing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [localObservations, setLocalObservations] = useState(job.technicalObservations || '');
  const [localTechNames, setLocalTechNames] = useState(job.techniciansNames || '');
  const [shareFormat, setShareFormat] = useState<'pdf' | 'docx'>('pdf');
  const [aiEditingPhoto, setAiEditingPhoto] = useState<MaintenancePhoto | null>(null);
  
  const t = (key: string) => (translations[lang] as any)[key] || key;

  const audioChunksRef = useRef<Blob[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const clientLogoInputRef = useRef<HTMLInputElement>(null);
  const companyLogoInputRef = useRef<HTMLInputElement>(null);
  
  const [uploadType, setUploadType] = useState<'before' | 'after' | 'observation'>('before');
  const [uploadCategory, setUploadCategory] = useState<string | null>(null);

  // Sauvegarde automatique toutes les 60 secondes
  useEffect(() => {
    const autoSaveTimer = setInterval(() => {
      onUpdate({
        ...job,
        techniciansNames: localTechNames,
        technicalObservations: localObservations,
        updatedAt: Date.now()
      });
    }, 60000);
    return () => clearInterval(autoSaveTimer);
  }, [localTechNames, localObservations, job, onUpdate]);

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const photo: MaintenancePhoto = {
        id: Date.now().toString(),
        type: uploadType,
        context: uploadCategory ? 'observation' : 'general',
        url: reader.result as string,
        timestamp: Date.now(),
        category: uploadCategory || undefined
      };
      await dbService.savePhoto({ ...photo, jobId: job.id } as any);
      onUpdate({ ...job, photos: [...(job.photos || []), photo] });
      setProcessing(false);
      setUploadCategory(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAISave = async (newUrl: string) => {
    if (!aiEditingPhoto) return;
    const updatedPhotos = job.photos.map(p => 
      p.id === aiEditingPhoto.id ? { ...p, url: newUrl } : p
    );
    onUpdate({ ...job, photos: updatedPhotos });
    setAiEditingPhoto(null);
  };

  const handleManualSave = () => {
    onUpdate({ 
      ...job, 
      techniciansNames: localTechNames, 
      technicalObservations: localObservations, 
      status: 'completed',
      updatedAt: Date.now() 
    });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      recorder.onstop = async () => {
        setProcessing(true);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = (reader.result as string).split(',')[1];
          const text = await transcribeAudio(base64);
          if (text) {
            setLocalObservations(prev => {
              const next = prev + (prev ? '\n' : '') + text;
              onUpdate({ ...job, technicalObservations: next });
              return next;
            });
          }
          setProcessing(false);
        };
        reader.readAsDataURL(audioBlob);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch (err) { alert("Microphone access denied"); }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
    }
  };

  const checklistByCat = useMemo(() => {
    return job.checklist.reduce((acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    }, {} as Record<string, ChecklistItem[]>);
  }, [job.checklist]);

  const completionPercentage = useMemo(() => {
    const total = job.checklist.length;
    const completed = job.checklist.filter(i => i.status !== 'pending').length;
    return Math.round((completed / total) * 100);
  }, [job.checklist]);

  const issuesFound = useMemo(() => {
    return job.checklist.filter(i => i.status === 'issue');
  }, [job.checklist]);

  const handleCategoryCommentChange = (category: string, text: string) => {
    onUpdate({
      ...job,
      categoryComments: {
        ...(job.categoryComments || {}),
        [category]: text
      }
    });
  };

  const triggerCategoryUpload = (category: string, method: 'camera' | 'gallery') => {
    setUploadType('observation');
    setUploadCategory(category);
    if (method === 'camera') {
      cameraInputRef.current?.click();
    } else {
      galleryInputRef.current?.click();
    }
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>, type: 'client' | 'company') => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      if (type === 'client') {
        onUpdateSite({ ...site, clientLogo: base64 });
      } else {
        onUpdateCompanyLogo(base64);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className={`flex flex-col h-full bg-slate-50 dark:bg-[#050810] relative overflow-hidden transition-colors duration-300 ${lang === 'ar' ? 'font-arabic' : ''}`}>
      <header className="bg-white dark:bg-[#0d1526] border-b border-black/5 dark:border-white/5 px-6 py-4 flex items-center justify-between sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className={`p-2 bg-slate-100 dark:bg-slate-800 rounded-xl dark:text-white active:scale-90 ${lang === 'ar' ? 'rotate-180' : ''}`}><ChevronLeft className="w-5 h-5" /></button>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-black dark:text-white uppercase truncate max-w-[150px] tracking-tight">{site.name}</h2>
            <div className="flex items-center gap-1.5 mt-0.5">
               {saveStatus === 'saving' ? (
                 <span className="text-[7px] font-black text-[#e35617] uppercase tracking-widest animate-pulse">Sauvegarde...</span>
               ) : saveStatus === 'saved' ? (
                 <span className="text-[7px] font-black text-green-500 uppercase tracking-widest">Enregistré</span>
               ) : (
                 <p className="text-[8px] font-bold text-black/30 dark:text-white/30 uppercase tracking-[0.2em]">{job.date}</p>
               )}
            </div>
          </div>
        </div>
        <button onClick={() => { handleManualSave(); onBack(); }} className="bg-[#e35617] text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase shadow-lg active:scale-95 transition-all">Terminer</button>
      </header>

      <div className="flex bg-white dark:bg-[#0d1526] border-b border-black/5 dark:border-white/5 px-4 shrink-0 overflow-x-auto no-scrollbar shadow-inner">
        {['checklist', 'photos', 'summary'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab as any)} className={`flex-1 py-4 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${activeTab === tab ? 'border-[#e35617] text-[#e35617]' : 'border-transparent text-black/20 dark:text-white/20'}`}>
            {t(tab)}
          </button>
        ))}
      </div>

      <main className="flex-1 overflow-y-auto p-4 space-y-6 pb-24">
        {activeTab === 'checklist' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <section className="bg-white dark:bg-[#0d1526] p-6 rounded-[32px] border border-black/5 dark:border-white/5 shadow-sm">
               <h3 className="text-[10px] font-black text-black/40 dark:text-white/40 uppercase mb-4 tracking-widest">{t('technicians')}</h3>
               <input 
                 value={localTechNames} 
                 onChange={(e) => { setLocalTechNames(e.target.value); }} 
                 placeholder={t('techPlaceholder')} 
                 className="w-full bg-slate-50 dark:bg-[#1a2333] border border-black/5 dark:border-white/5 rounded-2xl px-5 py-4 text-sm font-bold text-black dark:text-white outline-none focus:ring-2 focus:ring-[#e35617]" 
               />
            </section>
            
            <div className="space-y-10">
                {(Object.entries(checklistByCat) as [string, ChecklistItem[]][]).map(([cat, items]) => (
                  <div key={cat} id={`cat-${cat}`} className="space-y-4">
                    <div className="flex items-center gap-3 px-2">
                        <div className="w-1 h-4 bg-[#e35617] rounded-full"></div>
                        <h4 className="text-[10px] font-black uppercase text-[#e35617] tracking-widest">{t(cat)}</h4>
                    </div>
                    
                    <div className="space-y-3">
                      {items.map(item => (
                        <div key={item.id} className="bg-white dark:bg-[#0d1526] p-5 rounded-[28px] border border-black/5 dark:border-white/5 space-y-4 shadow-sm">
                          <p className="text-xs font-bold text-black dark:text-white leading-relaxed">{t(item.id)}</p>
                          <div className="flex gap-2">
                            {['ok', 'issue', 'na'].map(status => (
                              <button 
                                key={status} 
                                onClick={() => onUpdate({ ...job, checklist: job.checklist.map(c => c.id === item.id ? { ...c, status: status as any } : c) })} 
                                className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase border-2 transition-all ${item.status === status ? 'bg-black dark:bg-[#e35617] text-white border-black dark:border-[#e35617]' : 'bg-white dark:bg-[#1a2333] text-black/20 dark:text-white/20 border-black/5 dark:border-white/5'}`}
                              >
                                {t(status === 'ok' ? 'conforming' : status === 'issue' ? 'defect' : 'notApplicable')}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}

                      {/* Observations par catégorie */}
                      <div className="mt-4 bg-slate-50 dark:bg-[#111927] p-5 rounded-[28px] border border-dashed border-black/10 dark:border-white/10 space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[8px] font-black uppercase text-black/40 dark:text-white/40 tracking-widest">Observations : {t(cat)}</span>
                          <div className="flex gap-2">
                            <button onClick={() => triggerCategoryUpload(cat, 'camera')} className="p-2.5 bg-white dark:bg-[#1a2333] border border-black/5 dark:border-white/5 rounded-xl text-[#e35617] active:scale-90 shadow-sm"><CameraIcon className="w-3.5 h-3.5" /></button>
                            <button onClick={() => triggerCategoryUpload(cat, 'gallery')} className="p-2.5 bg-white dark:bg-[#1a2333] border border-black/5 dark:border-white/5 rounded-xl text-[#e35617] active:scale-90 shadow-sm"><ImageIcon className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                        <textarea 
                          value={job.categoryComments?.[cat] || ''} 
                          onChange={(e) => handleCategoryCommentChange(cat, e.target.value)} 
                          placeholder="..." 
                          className="w-full bg-transparent border-none text-[11px] font-medium text-black dark:text-white outline-none resize-none min-h-[80px]" 
                        />
                        {job.photos.filter(p => p.category === cat).length > 0 && (
                          <div className="flex gap-2 overflow-x-auto no-scrollbar pt-2">
                            {job.photos.filter(p => p.category === cat).map(photo => (
                              <div key={photo.id} className="relative w-20 h-20 shrink-0 rounded-xl overflow-hidden border border-black/5 dark:border-white/5">
                                <img src={photo.url} className="w-full h-full object-cover" alt="Section" />
                                <button onClick={() => onUpdate({ ...job, photos: job.photos.filter(ph => ph.id !== photo.id) })} className="absolute top-1 right-1 bg-black/60 backdrop-blur-sm text-white p-1 rounded-lg"><TrashIcon className="w-2 h-2" /></button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
            <button onClick={handleManualSave} className={`fixed bottom-24 ${lang === 'ar' ? 'left-6' : 'right-6'} w-16 h-16 bg-[#e35617] text-white rounded-full shadow-2xl flex items-center justify-center border-4 border-white dark:border-slate-900 z-50 active:scale-90 transition-all`}><SaveIcon className="w-7 h-7" /></button>
          </div>
        )}

        {activeTab === 'photos' && (
          <div className="space-y-8 animate-in slide-in-from-right duration-300">
            {(['before', 'after'] as const).map(type => (
              <section key={type} className="space-y-4">
                <h3 className="text-[10px] font-black uppercase text-black/40 dark:text-white/40 px-2 tracking-widest">{t(type === 'before' ? 'beforeState' : 'afterState')}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-2">
                    <button onClick={() => { setUploadType(type); setUploadCategory(null); cameraInputRef.current?.click(); }} className="w-full h-20 bg-white dark:bg-[#0d1526] border-2 border-dashed border-black/5 rounded-2xl flex items-center justify-center gap-2 text-black dark:text-white"><CameraIcon className="w-4 h-4 opacity-40" /><span className="text-[8px] font-black uppercase">Caméra</span></button>
                    <button onClick={() => { setUploadType(type); setUploadCategory(null); galleryInputRef.current?.click(); }} className="w-full h-20 bg-white dark:bg-[#0d1526] border-2 border-dashed border-black/5 rounded-2xl flex items-center justify-center gap-2 text-black dark:text-white"><ImageIcon className="w-4 h-4 opacity-40" /><span className="text-[8px] font-black uppercase">Galerie</span></button>
                  </div>
                  {job.photos.filter(p => p.type === type && !p.category).map(p => (
                    <div key={p.id} className="relative aspect-square rounded-[32px] overflow-hidden border border-black/5 shadow-sm group">
                      <img src={p.url} className="w-full h-full object-cover" alt="Status" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button onClick={() => setAiEditingPhoto(p)} className="p-2 bg-orange-500 text-black rounded-lg shadow-xl active:scale-90"><ZapIcon className="w-4 h-4" /></button>
                        <button onClick={() => onUpdate({ ...job, photos: job.photos.filter(ph => ph.id !== p.id) })} className="p-2 bg-white/20 text-white rounded-lg active:scale-90"><TrashIcon className="w-4 h-4" /></button>
                      </div>
                      <div className="absolute top-2 right-2 p-1.5 bg-orange-500 rounded-full shadow-lg pointer-events-none"><ZapIcon className="w-2.5 h-2.5 text-black" /></div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {activeTab === 'summary' && (
          <div className="space-y-8 pb-32 animate-in fade-in duration-300">
            {/* Aperçu d'avancement */}
            <section className="bg-white dark:bg-[#0d1526] p-6 rounded-[32px] border-2 border-[#e35617] shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-black text-black dark:text-white uppercase tracking-tight">Révision du Rapport</h3>
                  <p className="text-[9px] font-bold text-black/40 dark:text-white/40 uppercase tracking-widest">Vérifiez vos saisies avant l'exportation finale</p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-black text-[#e35617]">{completionPercentage}%</span>
                  <p className="text-[7px] font-black text-[#e35617] uppercase">Complété</p>
                </div>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div className="bg-[#e35617] h-full transition-all duration-1000" style={{ width: `${completionPercentage}%` }}></div>
              </div>
            </section>

            {/* Liste des défauts relevés */}
            <section className="bg-white dark:bg-[#0d1526] p-6 rounded-[32px] border border-red-500/10 shadow-sm">
                <h3 className="text-[10px] font-black uppercase text-red-500 mb-4 tracking-widest">Défauts relevés ({issuesFound.length})</h3>
                <div className="space-y-2">
                    {issuesFound.length > 0 ? issuesFound.map(issue => (
                        <div key={issue.id} className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-500/5 rounded-xl border border-red-500/10">
                            <div className="w-2 h-2 rounded-full bg-red-500 mt-1 shrink-0"></div>
                            <p className="text-[10px] font-bold text-red-700 dark:text-red-400">{t(issue.id)}</p>
                        </div>
                    )) : (
                        <p className="text-[10px] font-bold text-green-500 uppercase text-center py-2">Aucun défaut relevé</p>
                    )}
                </div>
            </section>

            {/* Logos */}
            <section className="flex gap-4">
              <div onClick={() => clientLogoInputRef.current?.click()} className="flex-1 aspect-video bg-white dark:bg-[#0d1526] border-2 border-dashed border-black/5 rounded-3xl flex flex-col items-center justify-center relative overflow-hidden active:scale-[0.98] cursor-pointer">
                {site.clientLogo ? <img src={site.clientLogo} className="w-full h-full object-contain p-2" /> : <><ImageIcon className="w-6 h-6 text-black/10 dark:text-white/10" /><span className="text-[8px] font-black uppercase text-black/40 dark:text-white/40 mt-2">Logo Client</span></>}
                <input type="file" ref={clientLogoInputRef} accept="image/*" className="hidden" onChange={(e) => handleLogoUpload(e, 'client')} />
              </div>
              <div onClick={() => companyLogoInputRef.current?.click()} className="flex-1 aspect-video bg-white dark:bg-[#0d1526] border-2 border-dashed border-black/5 rounded-3xl flex flex-col items-center justify-center relative overflow-hidden active:scale-[0.98] cursor-pointer">
                {companyLogo ? <img src={companyLogo} className="w-full h-full object-contain p-2" /> : <><BrandBurstLogo className="w-12 h-12 opacity-10" /><span className="text-[8px] font-black uppercase text-black/40 dark:text-white/40 mt-1">Logo Société</span></>}
                <input type="file" ref={companyLogoInputRef} accept="image/*" className="hidden" onChange={(e) => handleLogoUpload(e, 'company')} />
              </div>
            </section>

            {/* Observations générales et dictée vocale */}
            <section className="bg-white dark:bg-[#0d1526] p-6 rounded-[32px] border border-black/5 dark:border-white/5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-4">
                <div><h3 className="text-[10px] font-black uppercase text-black/40 dark:text-white/40 tracking-widest">{t('observations')}</h3><p className="text-[8px] font-bold text-[#e35617] uppercase mt-1 tracking-wider">{t('voiceDictation')}</p></div>
                <button 
                    onMouseDown={startRecording} 
                    onMouseUp={stopRecording} 
                    onTouchStart={startRecording} 
                    onTouchEnd={stopRecording} 
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all shadow-xl ${isRecording ? 'bg-red-500 scale-110 shadow-red-500/40' : 'bg-[#e35617] text-white shadow-[#e35617]/40'}`}
                >
                    <RadioIcon className="w-6 h-6" />
                </button>
              </div>
              <textarea 
                value={localObservations} 
                onChange={(e) => { setLocalObservations(e.target.value); }} 
                placeholder="..." 
                className="w-full min-h-[150px] bg-slate-50 dark:bg-[#1a2333] rounded-2xl p-5 text-sm font-medium text-black dark:text-white outline-none resize-none border-none focus:ring-2 focus:ring-[#e35617]" 
              />
            </section>

            {/* Actions d'export */}
            <section className="bg-white dark:bg-[#0d1526] p-6 rounded-[32px] border border-black/5 dark:border-white/5 space-y-4">
              <div className="flex flex-col gap-4">
                <span className="text-[9px] font-black uppercase text-black/40 dark:text-white/40 tracking-widest text-center">Exportation du rapport final</span>
                <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-2xl">
                  <button onClick={() => setShareFormat('pdf')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${shareFormat === 'pdf' ? 'bg-white dark:bg-[#1a2333] text-orange-500 shadow-sm' : 'text-black/20 dark:text-white/20'}`}>PDF</button>
                  <button onClick={() => setShareFormat('docx')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${shareFormat === 'docx' ? 'bg-white dark:bg-[#1a2333] text-blue-500 shadow-sm' : 'text-black/20 dark:text-white/20'}`}>WORD</button>
                </div>
              </div>

              <button onClick={() => exportService.generatePDF(job, site, lang)} className="w-full bg-black dark:bg-[#e35617] text-white font-black py-6 rounded-[32px] flex items-center justify-center gap-4 uppercase tracking-[0.25em] text-[11px] shadow-2xl active:scale-95 transition-all"><FileTextIcon className="w-5 h-5" /> {t('generatePdf')}</button>
            </section>
          </div>
        )}
      </main>

      {aiEditingPhoto && (
        <AIPhotoEditor 
          photo={aiEditingPhoto} 
          onSave={handleAISave} 
          onClose={() => setAiEditingPhoto(null)} 
          lang={lang} 
        />
      )}

      {processing && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[200] flex items-center justify-center">
          <div className="bg-white dark:bg-[#0d1526] p-10 rounded-[40px] shadow-2xl flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-[10px] font-black uppercase dark:text-white">Chargement...</p>
          </div>
        </div>
      )}

      <input type="file" ref={cameraInputRef} accept="image/*" capture="environment" className="hidden" onChange={handlePhotoUpload} />
      <input type="file" ref={galleryInputRef} accept="image/*" className="hidden" onChange={handlePhotoUpload} />
    </div>
  );
};

export default MaintenanceForm;
