
import React, { useState, useEffect } from 'react';
import { MonitoringLink, Site } from '../types';
import { storageService } from '../services/storageService';
import { PlusIcon, TrashIcon, RadioIcon, ChevronLeft, SaveIcon, SiteIcon } from './Icons';
import { translations, Language } from '../translations';

interface Props {
  sites: Site[];
  lang: Language;
  onUpdateLinks?: (links: MonitoringLink[]) => void;
}

const MonitoringView: React.FC<Props> = ({ sites, lang, onUpdateLinks }) => {
  const [links, setLinks] = useState<MonitoringLink[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLink, setNewLink] = useState({ title: '', url: '', siteId: '' });
  
  const t = (key: keyof typeof translations['fr']) => translations[lang][key] || key;

  useEffect(() => {
    setLinks(storageService.getMonitoringLinks());
  }, []);

  const handleAddLink = () => {
    if (!newLink.title || !newLink.url) return;
    let finalUrl = newLink.url.startsWith('http') ? newLink.url : 'https://' + newLink.url;
    const link: MonitoringLink = { id: Date.now().toString(), title: newLink.title, url: finalUrl, siteId: newLink.siteId || undefined };
    const updated = [...links, link];
    setLinks(updated);
    storageService.saveMonitoringLinks(updated);
    if (onUpdateLinks) onUpdateLinks(updated);
    setShowAddModal(false);
    setNewLink({ title: '', url: '', siteId: '' });
  };

  const handleDeleteLink = (id: string) => {
    if (window.confirm('Voulez-vous supprimer ce lien de monitoring ?')) {
      const updated = links.filter(l => l.id !== id);
      setLinks(updated);
      storageService.saveMonitoringLinks(updated);
      if (onUpdateLinks) onUpdateLinks(updated);
    }
  };

  return (
    <div className={`space-y-6 ${lang === 'ar' ? 'font-arabic' : ''}`}>
      <div className="px-1 flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-black dark:text-white uppercase tracking-tight">{t('monitoringTitle')}</h2>
          <p className="text-[10px] text-black/40 dark:text-white/40 font-bold uppercase tracking-widest mt-1">{t('monitoringSubtitle')}</p>
        </div>
        <button onClick={() => setShowAddModal(true)} className="bg-orange-500 text-white p-3 rounded-2xl shadow-xl shadow-orange-100 active:scale-95 transition-all">
          <PlusIcon className="w-6 h-6" strokeWidth={3} />
        </button>
      </div>

      <div className="space-y-4">
        {links.length > 0 ? (
          links.map(link => {
            const site = sites.find(s => s.id === link.siteId);
            return (
              <div key={link.id} className="bg-white dark:bg-[#0d1526] p-5 rounded-[32px] shadow-sm border border-black/5 dark:border-white/5 flex items-center justify-between group transition-all">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-12 h-12 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center shrink-0"><RadioIcon className="w-6 h-6" /></div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-black text-black dark:text-white text-sm tracking-tight truncate">{link.title}</h3>
                    {site && <div className="flex items-center gap-1 mt-0.5"><SiteIcon className="w-3 h-3 text-black/20 dark:text-white/20" /><span className="text-[9px] font-bold text-black/30 dark:text-white/30 uppercase tracking-widest">{site.name}</span></div>}
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4">
                  <button onClick={() => window.open(link.url, '_blank')} className="bg-black dark:bg-[#e35617] text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest active:scale-90 transition-transform">{t('open')}</button>
                  <button onClick={() => handleDeleteLink(link.id)} className="p-2 text-black/10 dark:text-white/10 hover:text-red-500 active:scale-90 transition-all"><TrashIcon className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-20 flex flex-col items-center justify-center text-center px-10">
            <div className="w-20 h-20 bg-slate-50 dark:bg-white/5 rounded-[32px] flex items-center justify-center mb-6 border border-black/5 dark:border-white/5"><RadioIcon className="w-10 h-10 text-black/10 dark:text-white/10" /></div>
            <h3 className="text-black/40 dark:text-white/40 font-black text-xs uppercase tracking-widest">{t('monitoringTitle')}</h3>
          </div>
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0d1526] w-full max-w-md rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl animate-in slide-in-from-bottom duration-300 border border-white/5">
            <div className="flex items-center justify-between mb-8">
              <h3 className="font-black text-xl uppercase tracking-tight text-black dark:text-white">{t('addLink')}</h3>
              <button onClick={() => setShowAddModal(false)} className="bg-slate-100 dark:bg-slate-800 text-black/40 dark:text-white/40 p-3 rounded-2xl"><ChevronLeft className={`w-5 h-5 ${lang === 'ar' ? 'rotate-270' : 'rotate-90'}`} /></button>
            </div>
            <div className="space-y-4">
              <div><label className="text-[10px] font-black text-black/40 dark:text-white/40 uppercase mb-1 block">{t('linkTitle')}</label><input type="text" value={newLink.title} onChange={e => setNewLink({...newLink, title: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-800 border border-black/5 dark:border-white/5 rounded-2xl px-5 py-4 text-sm font-bold text-black dark:text-white outline-none" /></div>
              <div><label className="text-[10px] font-black text-black/40 dark:text-white/40 uppercase mb-1 block">{t('linkUrl')}</label><input type="text" value={newLink.url} onChange={e => setNewLink({...newLink, url: e.target.value})} placeholder="https://..." className="w-full bg-slate-50 dark:bg-slate-800 border border-black/5 dark:border-white/5 rounded-2xl px-5 py-4 text-sm font-bold text-black dark:text-white outline-none" /></div>
              <div><label className="text-[10px] font-black text-black/40 dark:text-white/40 uppercase mb-1 block">{t('associateSite')}</label><select value={newLink.siteId} onChange={e => setNewLink({...newLink, siteId: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-800 border border-black/5 dark:border-white/5 rounded-2xl px-5 py-4 text-sm font-bold text-black dark:text-white outline-none"><option value="">{t('noSite')}</option>{sites.map(site => (<option key={site.id} value={site.id}>{site.name}</option>))}</select></div>
              <button onClick={handleAddLink} className="w-full bg-[#e35617] text-white font-black py-5 rounded-2xl shadow-xl active:scale-95 transition-all text-sm uppercase tracking-widest flex items-center justify-center gap-3 mt-4"><SaveIcon className="w-5 h-5" /> {t('save')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MonitoringView;
