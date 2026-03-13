
import React, { useState } from 'react';
import { Site, MaintenanceJob } from '../types';
import { storageService } from '../services/storageService';
import { exportService } from '../services/exportService';
import { FileTextIcon, TrashIcon, DownloadIcon, ShareIcon, WhatsAppIcon, MailIcon } from './Icons';
import { translations, Language } from '../translations';

interface Props {
  sites: Site[];
  jobs: MaintenanceJob[];
  onDeleteJob: (jobId: string) => void;
  lang: Language;
}

const ReportsView: React.FC<Props> = ({ sites, jobs, onDeleteJob, lang }) => {
  const [selectedJob, setSelectedJob] = useState<{job: MaintenanceJob, site: Site} | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  
  const t = (key: keyof typeof translations['fr']) => translations[lang][key] || key;
  
  // Filtrer les rapports : seulement ceux terminés ET ayant commencé à être remplis
  const completedJobs = jobs.filter(j => 
    j.status === 'completed' && 
    j.checklist.some(item => item.status !== 'pending')
  ).sort((a, b) => b.date.localeCompare(a.date));

  const handleExport = async (format: 'pdf' | 'docx' | 'pptx') => {
    if (!selectedJob) return;
    setIsExporting(true);
    try {
      if (format === 'pdf') exportService.generatePDF(selectedJob.job, selectedJob.site, lang);
      else if (format === 'docx') await exportService.downloadWord(selectedJob.job, selectedJob.site);
      else if (format === 'pptx') await exportService.downloadPPT(selectedJob.job, selectedJob.site);
    } catch (err) {
      alert("Error exporting report");
    } finally {
      setIsExporting(false);
      setSelectedJob(null);
    }
  };

  const handleShare = async (method: 'whatsapp' | 'email') => {
    if (!selectedJob) return;
    
    const siteName = selectedJob.site.name;
    const jobDate = selectedJob.job.date;
    const subject = `Rapport de Maintenance PV - ${siteName} (${jobDate})`;
    const body = `Bonjour, veuillez trouver ci-joint les informations concernant l'intervention de maintenance du ${jobDate} sur le site ${siteName}.`;
    
    if (method === 'whatsapp') {
      const waUrl = `https://wa.me/?text=${encodeURIComponent(subject + '\n' + body)}`;
      window.open(waUrl, '_blank');
    } else {
      const mailUrl = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = mailUrl;
    }
    
    // Si l'API Web Share est supportée, on peut tenter de partager le fichier Word/Excel généré
    if (navigator.share && method === 'whatsapp') {
        // Optionnel : on pourrait générer le blob ici et l'envoyer via navigator.share
        console.log("Web Share available - Fallback used for specific service URLs");
    }
  };

  const handleConfirmDelete = (e: React.MouseEvent | React.TouchEvent, jobId: string) => {
    // Empêcher l'ouverture du menu d'exportation (le clic sur le parent)
    e.preventDefault();
    e.stopPropagation();
    
    if (window.confirm(t('destroyConfirm'))) {
      onDeleteJob(jobId);
    }
  };

  return (
    <div className={`space-y-6 ${lang === 'ar' ? 'font-arabic' : ''}`}>
      <div className="px-1">
        <h2 className="text-2xl font-black text-black dark:text-white tracking-tight uppercase">{t('archivesTitle')}</h2>
        <p className="text-[10px] text-black/40 dark:text-white/40 font-bold uppercase tracking-widest mt-1">{t('archivesSubtitle')}</p>
      </div>

      <div className="space-y-3 pb-20">
        {completedJobs.length > 0 ? (
          completedJobs.map(job => {
            const site = sites.find(s => s.id === job.siteId);
            return (
              <div 
                key={job.id} 
                onClick={() => site && setSelectedJob({job, site})} 
                className="bg-white dark:bg-[#0d1526] p-5 rounded-[28px] shadow-sm border border-black/5 dark:border-white/5 flex items-center justify-between active:scale-[0.99] transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-12 h-12 bg-orange-50 dark:bg-orange-500/10 text-orange-600 rounded-2xl flex items-center justify-center shrink-0">
                    <FileTextIcon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-black dark:text-white text-sm tracking-tight truncate">{site?.name || 'Site Inconnu'}</h3>
                    <p className="text-[10px] text-black/40 dark:text-white/40 font-bold uppercase mt-0.5">{job.date}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2 ml-4">
                  {/* Bouton de suppression activé et protégé contre le bubbling */}
                  <button 
                    type="button"
                    onClick={(e) => handleConfirmDelete(e, job.id)} 
                    className="p-3 bg-red-50 dark:bg-red-500/10 text-red-500 rounded-xl active:scale-90 hover:bg-red-100 dark:hover:bg-red-500/20 transition-all border border-red-100 dark:border-red-500/20 z-10"
                    aria-label={t('destroyBtn')}
                  >
                    <TrashIcon className="w-5 h-5" />
                  </button>

                  <div className="bg-[#e35617] text-white p-3 rounded-xl shadow-lg shadow-orange-500/20 flex items-center justify-center">
                    <DownloadIcon className="w-5 h-5" strokeWidth={3} />
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-20 flex flex-col items-center justify-center text-center px-10">
            <div className="w-20 h-20 bg-slate-50 dark:bg-white/5 rounded-[32px] flex items-center justify-center mb-6 border border-black/5 dark:border-white/5">
              <FileTextIcon className="w-10 h-10 text-black/10 dark:text-white/10" />
            </div>
            <h3 className="text-black/40 dark:text-white/40 font-black text-xs uppercase tracking-widest">{t('noArchives')}</h3>
          </div>
        )}
      </div>

      {selectedJob && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-end justify-center p-4">
          <div className="bg-white dark:bg-[#0d1526] w-full max-w-sm rounded-[40px] p-8 shadow-2xl animate-in slide-in-from-bottom duration-300 border-t border-white/5 overflow-y-auto max-h-[90vh] no-scrollbar">
            <h3 className="text-lg font-black text-black dark:text-white uppercase tracking-tight mb-6 text-center">{t('exportReport')}</h3>
            
            <div className="space-y-6">
              {/* Export Formats */}
              <div className="space-y-3">
                <button onClick={() => handleExport('pdf')} className="w-full flex items-center justify-between p-5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-black/5 dark:border-white/5 hover:bg-orange-50 dark:hover:bg-orange-500/10 transition-colors">
                  <span className="text-xs font-black uppercase tracking-widest text-black dark:text-white">{t('formatPdf')}</span>
                  <span className="text-[8px] bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 px-2 py-1 rounded-md font-black">PDF</span>
                </button>
                <button onClick={() => handleExport('docx')} className="w-full flex items-center justify-between p-5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-black/5 dark:border-white/5 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors">
                  <span className="text-xs font-black uppercase tracking-widest text-black dark:text-white">{t('formatWord')}</span>
                  <span className="text-[8px] bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 px-2 py-1 rounded-md font-black">DOCX</span>
                </button>
                <button onClick={() => handleExport('pptx')} className="w-full flex items-center justify-between p-5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-black/5 dark:border-white/5 hover:bg-orange-50 dark:hover:bg-orange-500/10 transition-colors">
                  <span className="text-xs font-black uppercase tracking-widest text-black dark:text-white">{t('formatPpt')}</span>
                  <span className="text-[8px] bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 px-2 py-1 rounded-md font-black">PPTX</span>
                </button>
              </div>

              {/* Share Options */}
              <div className="space-y-3 pt-4 border-t border-black/5 dark:border-white/5">
                <div className="flex items-center gap-2 mb-3">
                  <ShareIcon className="w-3 h-3 text-orange-500" />
                  <span className="text-[9px] font-black uppercase text-black/40 dark:text-white/40 tracking-[0.2em]">{t('share')}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => handleShare('whatsapp')} className="flex items-center justify-center gap-3 p-4 rounded-2xl bg-green-500 text-white shadow-lg shadow-green-500/20 active:scale-95 transition-all">
                    <WhatsAppIcon className="w-5 h-5" />
                    <span className="text-[10px] font-black uppercase tracking-widest">{t('shareWhatsApp')}</span>
                  </button>
                  <button onClick={() => handleShare('email')} className="flex items-center justify-center gap-3 p-4 rounded-2xl bg-slate-800 text-white shadow-lg active:scale-95 transition-all">
                    <MailIcon className="w-5 h-5" />
                    <span className="text-[10px] font-black uppercase tracking-widest">{t('shareEmail')}</span>
                  </button>
                </div>
              </div>

              <button onClick={() => setSelectedJob(null)} className="w-full py-4 text-[10px] font-black text-black/40 dark:text-white/40 uppercase tracking-widest mt-2">{t('close')}</button>
            </div>
          </div>
        </div>
      )}

      {isExporting && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[200] flex items-center justify-center">
          <div className="bg-white dark:bg-slate-900 p-10 rounded-[40px] shadow-2xl flex flex-col items-center gap-6">
            <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-[10px] font-black uppercase dark:text-white">{t('processing')}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsView;
