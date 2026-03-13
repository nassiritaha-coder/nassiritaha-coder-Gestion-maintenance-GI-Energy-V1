
import React, { useState, useEffect } from 'react';
import { Site, ChecklistItem } from '../types';
import { storageService } from '../services/storageService';
import { ChevronLeft, TrashIcon, PlusIcon, TerminalIcon, SaveIcon, SiteIcon, ClipboardIcon, ZapIcon, PanelGridIcon, CheckIcon } from './Icons';
import { translations, Language } from '../translations';

interface Props {
  onBack: () => void;
  onUpdateSites: (sites: Site[]) => void;
  lang: Language;
}

const DeveloperView: React.FC<Props> = ({ onBack, onUpdateSites, lang }) => {
  const [activeTab, setActiveTab] = useState<'sites' | 'checklist'>('sites');
  const [step, setStep] = useState<'info' | 'configure-checklist'>('info');
  const [sites, setSites] = useState<Site[]>([]);
  const [masterChecklist, setMasterChecklist] = useState<ChecklistItem[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newSite, setNewSite] = useState<Partial<Site>>({ name: '', address: '', capacitykWp: 0, panelsCount: 0 });
  const [selectedChecklistIds, setSelectedChecklistIds] = useState<Set<string>>(new Set());
  const [newItem, setNewItem] = useState({ label: '', category: 'Panneaux photovoltaïques' });

  const t = (key: keyof typeof translations['fr']) => translations[lang][key] || key;

  useEffect(() => {
    setSites(storageService.getSites());
    const mc = storageService.getChecklist();
    setMasterChecklist(mc);
    setSelectedChecklistIds(new Set(mc.map(i => i.id)));
  }, []);

  const handleFinalizeSite = () => {
    const siteChecklist = masterChecklist.filter(item => selectedChecklistIds.has(item.id));
    const site: Site = {
      id: Date.now().toString(),
      name: (newSite.name || 'SANS NOM').toUpperCase(),
      address: newSite.address || '',
      capacitykWp: newSite.capacitykWp || 0,
      installDate: new Date().toISOString().split('T')[0],
      panelsCount: newSite.panelsCount || 0,
      panelBrand: '', inverterModel: '', dataloggerBrand: '', intervenants: [],
      defaultChecklist: siteChecklist,
      updatedAt: Date.now()
    };
    const updated = [...sites, site];
    setSites(updated);
    storageService.saveSites(updated);
    onUpdateSites(updated);
    setNewSite({ name: '', address: '', capacitykWp: 0, panelsCount: 0 });
    setStep('info');
  };

  const categories = Array.from(new Set(masterChecklist.map(i => i.category)));

  return (
    <div className={`flex flex-col h-full bg-[#0a0a0a] text-white font-mono relative overflow-hidden ${lang === 'ar' ? 'font-arabic' : ''}`}>
      <header className="px-6 py-6 border-b border-white/5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 bg-white/5 rounded-xl"><ChevronLeft className={`w-5 h-5 text-orange-500 ${lang === 'ar' ? 'rotate-180' : ''}`} /></button>
          <div>
            <h2 className="text-sm font-black uppercase tracking-widest text-orange-500">{t('terminalTitle')}</h2>
            <p className="text-[8px] opacity-40 uppercase">{t('terminalSubtitle')}</p>
          </div>
        </div>
        <TerminalIcon className="w-5 h-5 text-orange-500" />
      </header>

      <div className="flex border-b border-white/5 bg-white/2">
        <button onClick={() => { setActiveTab('sites'); setStep('info'); }} className={`flex-1 py-4 text-[10px] font-black uppercase tracking-widest ${activeTab === 'sites' ? 'text-orange-500 border-b-2 border-orange-500' : 'opacity-40'}`}>{t('parcManagement')}</button>
        <button onClick={() => setActiveTab('checklist')} className={`flex-1 py-4 text-[10px] font-black uppercase tracking-widest ${activeTab === 'checklist' ? 'text-orange-500 border-b-2 border-orange-500' : 'opacity-40'}`}>{t('masterChecklist')}</button>
      </div>

      <main className="flex-1 overflow-y-auto p-6 space-y-8">
        {activeTab === 'sites' && (
          <div className="space-y-8">
            {step === 'info' && (
              <section className="bg-white/5 p-6 rounded-3xl border border-white/5 space-y-6">
                <h3 className="text-[10px] font-black text-white uppercase tracking-widest">{t('newSystem')}</h3>
                <div className="space-y-4">
                    <div><label className="text-[8px] text-white/40 uppercase mb-1 block">{t('siteName')}</label><input value={newSite.name} onChange={e => setNewSite({...newSite, name: e.target.value})} placeholder="..." className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-xs outline-none" /></div>
                    <div><label className="text-[8px] text-white/40 uppercase mb-1 block">{t('address')}</label><input value={newSite.address} onChange={e => setNewSite({...newSite, address: e.target.value})} placeholder="..." className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-xs outline-none" /></div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="text-[8px] text-white/40 uppercase mb-1 block">{t('power')}</label><div className="relative"><ZapIcon className="absolute left-3 top-3 w-3 h-3 opacity-20" /><input type="number" value={newSite.capacitykWp || ''} onChange={e => setNewSite({...newSite, capacitykWp: Number(e.target.value)})} className="w-full bg-black border border-white/10 rounded-xl pl-9 pr-4 py-3 text-xs outline-none" /></div></div>
                        <div><label className="text-[8px] text-white/40 uppercase mb-1 block">{t('panels')}</label><div className="relative"><PanelGridIcon className="absolute left-3 top-3 w-3 h-3 opacity-20" /><input type="number" value={newSite.panelsCount || ''} onChange={e => setNewSite({...newSite, panelsCount: Number(e.target.value)})} className="w-full bg-black border border-white/10 rounded-xl pl-9 pr-4 py-3 text-xs outline-none" /></div></div>
                    </div>
                    <button onClick={() => setStep('configure-checklist')} className="w-full bg-orange-500 text-black py-4 rounded-xl text-[10px] font-black uppercase active:scale-95 transition-all mt-4">{t('configurePoints')}</button>
                </div>
              </section>
            )}

            {step === 'configure-checklist' && (
              <section className="space-y-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <h3 className="text-[10px] font-black text-white uppercase">{t('configurePoints')}</h3>
                    <button onClick={() => setStep('info')} className="text-[8px] uppercase text-white/40">{t('cancel')}</button>
                </div>
                <div className="space-y-6">
                    {categories.map(cat => (
                        <div key={cat} className="space-y-2">
                            <h4 className="text-[8px] font-black text-orange-500/60 uppercase ml-1">{cat}</h4>
                            {masterChecklist.filter(i => i.category === cat).map(item => (
                                <button key={item.id} onClick={() => { const n = new Set(selectedChecklistIds); if(n.has(item.id)) n.delete(item.id); else n.add(item.id); setSelectedChecklistIds(n); }} className={`w-full p-4 rounded-xl text-left text-[10px] flex items-center justify-between border transition-all ${selectedChecklistIds.has(item.id) ? 'bg-orange-500/10 border-orange-500/50 text-white' : 'bg-white/2 border-transparent text-white/20'}`}>
                                    <span className="flex-1 leading-relaxed pr-4">{item.label}</span>
                                    {selectedChecklistIds.has(item.id) && <CheckIcon className="w-4 h-4 text-orange-500" />}
                                </button>
                            ))}
                        </div>
                    ))}
                </div>
                <button onClick={handleFinalizeSite} className="w-full bg-orange-500 text-black py-4 rounded-xl text-[10px] font-black uppercase sticky bottom-6 shadow-2xl flex items-center justify-center gap-3"><SaveIcon className="w-4 h-4" /> {t('registerNewSite')}</button>
              </section>
            )}

            {step === 'info' && (
              <div className="space-y-4 pt-8 border-t border-white/10">
                  <h3 className="text-[10px] font-black text-white uppercase flex items-center gap-2"><SiteIcon className="w-4 h-4 opacity-40" /> {t('activeParc')}</h3>
                  {sites.map(site => (
                      <div key={site.id} className="bg-white/2 border border-white/5 p-5 rounded-[24px] flex items-start justify-between">
                          <div className="flex-1">
                              <p className="text-xs font-black uppercase text-white">{site.name}</p>
                              <p className="text-[8px] opacity-40 mt-1 truncate max-w-[200px]">{site.address}</p>
                          </div>
                          <button onClick={() => setConfirmDeleteId(site.id)} className="p-2.5 text-red-500/20 hover:text-red-500 rounded-xl"><TrashIcon className="w-5 h-5" /></button>
                      </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'checklist' && (
          <div className="space-y-6">
            <section className="bg-white/5 p-6 rounded-3xl border border-white/5 space-y-4">
                <h3 className="text-[10px] font-black text-orange-500 uppercase">{t('addItemMaster')}</h3>
                <div className="space-y-3">
                    <textarea value={newItem.label} onChange={e => setNewItem({...newItem, label: e.target.value})} placeholder={t('definition')} className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-xs outline-none min-h-[100px]" />
                    <button onClick={() => { if(!newItem.label) return; const i = { id: 'c-'+Date.now(), label: newItem.label, category: newItem.category, status: 'pending' } as ChecklistItem; const u = [...masterChecklist, i]; setMasterChecklist(u); storageService.saveChecklist(u); setNewItem({...newItem, label: ''}); }} className="w-full bg-white/10 text-white py-3 rounded-xl text-[10px] font-black uppercase">{t('save')}</button>
                </div>
            </section>
          </div>
        )}
      </main>

      {confirmDeleteId && (
        <div className="fixed inset-0 bg-[#0a0a0a]/95 backdrop-blur-md z-[100] flex items-center justify-center p-8 text-center animate-in fade-in duration-300">
            <div className="max-w-xs space-y-6">
                <div className="w-20 h-20 bg-red-500/20 text-red-500 rounded-[32px] flex items-center justify-center mx-auto"><TrashIcon className="w-10 h-10" /></div>
                <div className="space-y-2">
                    <h3 className="text-xl font-black uppercase text-white">{t('destroyConfirm')}</h3>
                    <p className="text-[10px] text-white/40 uppercase font-black leading-relaxed tracking-widest">{t('destroyWarning')}</p>
                </div>
                <div className="space-y-3">
                    <button onClick={() => { const u = sites.filter(s => s.id !== confirmDeleteId); setSites(u); storageService.saveSites(u); onUpdateSites(u); setConfirmDeleteId(null); }} className="w-full bg-red-600 text-white py-5 rounded-2xl text-[10px] font-black uppercase">{t('destroyBtn')}</button>
                    <button onClick={() => setConfirmDeleteId(null)} className="w-full bg-white/5 text-white/40 py-4 rounded-2xl text-[10px] font-black uppercase">{t('cancel')}</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default DeveloperView;
