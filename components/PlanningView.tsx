
import React, { useState, useMemo, useRef } from 'react';
import { Site, MaintenanceJob } from '../types';
import { PlusIcon, ChevronLeft, DownloadIcon, BellIcon, AlarmClockIcon, UploadIcon, TrashIcon, CalendarIcon } from './Icons';
import { exportService } from '../services/exportService';
import { storageService } from '../services/storageService';
import { translations, Language } from '../translations';

interface Props {
  sites: Site[];
  jobs: MaintenanceJob[];
  onScheduleJob: (siteId: string, date: string) => void;
  onSelectJob: (jobId: string) => void;
  onUpdateJob?: (job: MaintenanceJob) => void;
  onImportJobs?: (jobs: MaintenanceJob[]) => void;
  lang: Language;
}

// Helper interne pour obtenir YYYY-MM-DD en local
const toLocalDateStr = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const PlanningView: React.FC<Props> = ({ sites, jobs, onScheduleJob, onSelectJob, onUpdateJob, onImportJobs, lang }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState(() => toLocalDateStr(new Date()));
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const t = (key: keyof typeof translations['fr']) => translations[lang][key] || key;

  const getISOWeek = (date: Date) => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  };

  const calendarData = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    
    let startDay = firstDayOfMonth.getDay();
    startDay = startDay === 0 ? 6 : startDay - 1;
    
    const days = [];
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      days.push({ date: d, currentMonth: false });
    }
    
    for (let i = 1; i <= lastDayOfMonth.getDate(); i++) {
      const d = new Date(year, month, i);
      days.push({ date: d, currentMonth: true });
    }
    
    const remainingSlots = 42 - days.length;
    for (let i = 1; i <= remainingSlots; i++) {
      const d = new Date(year, month + 1, i);
      days.push({ date: d, currentMonth: false });
    }

    const weeks = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }
    
    return weeks;
  }, [currentDate]);

  const jobsForSelectedDate = jobs.filter(j => j.date === selectedDateStr);
  
  const changeMonth = (offset: number) => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + offset, 1));
  };

  const handleDayClick = (dStr: string) => {
    if (isMultiSelectMode) {
      const next = new Set(selectedDates);
      if (next.has(dStr)) next.delete(dStr);
      else next.add(dStr);
      setSelectedDates(next);
    } else {
      setSelectedDateStr(dStr);
    }
  };

  const handleExcelExport = async () => {
    setIsProcessing(true);
    try {
      await exportService.downloadExcelPlanning(jobs, sites, currentDate.getFullYear());
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    try {
      const importedJobs = await exportService.importExcelPlanning(file, sites);
      if (onImportJobs) {
        onImportJobs(importedJobs);
        alert(`${importedJobs.length} ${t('importSuccess')}`);
      }
    } catch (err) {
      alert(t('importError'));
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleAlarm = (e: React.MouseEvent, job: MaintenanceJob) => {
    e.stopPropagation();
    const updated = { ...job, hasAlarm: !job.hasAlarm, updatedAt: Date.now() };
    if (onUpdateJob) {
      onUpdateJob(updated);
    } else {
      storageService.updateJob(updated);
    }
  };

  const handleScheduleMulti = (siteId: string) => {
    selectedDates.forEach(date => {
      onScheduleJob(siteId, date);
    });
    setSelectedDates(new Set());
    setIsMultiSelectMode(false);
    setShowAddModal(false);
  };

  const monthName = currentDate.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'fr-FR', { month: 'long', year: 'numeric' });

  return (
    <div className={`space-y-6 ${lang === 'ar' ? 'font-arabic' : ''}`}>
      <div className="flex flex-col gap-4 px-1">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-black dark:text-white uppercase tracking-tight leading-none">{monthName}</h2>
            <p className="text-[10px] font-black text-orange-500 uppercase tracking-widest mt-1">{t('planningSubtitle')}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => changeMonth(-1)} className={`p-3 bg-white dark:bg-[#1a2333] rounded-2xl border border-black/5 dark:border-white/5 active:scale-90 transition-transform ${lang === 'ar' ? 'rotate-180' : ''}`}>
              <ChevronLeft className="w-4 h-4 text-black dark:text-white" />
            </button>
            <button onClick={() => changeMonth(1)} className={`p-3 bg-white dark:bg-[#1a2333] rounded-2xl border border-black/5 dark:border-white/5 active:scale-90 transition-transform ${lang === 'ar' ? '' : 'rotate-180'}`}>
              <ChevronLeft className="w-4 h-4 text-black dark:text-white" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
          <button 
            onClick={() => {
              setIsMultiSelectMode(!isMultiSelectMode);
              if (!isMultiSelectMode) setSelectedDates(new Set([selectedDateStr]));
              else setSelectedDates(new Set());
            }} 
            className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all whitespace-nowrap ${isMultiSelectMode ? 'bg-orange-500 text-white border-orange-500 shadow-lg' : 'bg-white dark:bg-[#0d1526] text-black/40 dark:text-white/40 border-black/5 dark:border-white/5'}`}
          >
            {t('multiSelect')}
          </button>
          
          {selectedDates.size > 0 && isMultiSelectMode && (
            <button onClick={() => setSelectedDates(new Set())} className="px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest bg-slate-100 dark:bg-slate-800 text-slate-500 border border-transparent whitespace-nowrap">
              {t('deselectAll')}
            </button>
          )}

          <div className="flex-1"></div>

          <input type="file" ref={fileInputRef} onChange={handleFileImport} accept=".xlsx, .xls" className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} className="p-2.5 bg-blue-600 text-white rounded-xl active:scale-90 transition-transform shadow-lg shadow-blue-500/20">
            <UploadIcon className="w-5 h-5" />
          </button>
          <button onClick={handleExcelExport} className="p-2.5 bg-green-600 text-white rounded-xl active:scale-90 transition-transform shadow-lg shadow-green-500/20">
            <DownloadIcon className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0d1526] rounded-[32px] shadow-sm border border-black/5 dark:border-white/5 overflow-hidden">
        <div className="grid grid-cols-[40px_repeat(7,1fr)] border-b border-black/5 dark:border-white/5 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="py-3 text-center border-r border-black/5 dark:border-white/5">
             <span className="text-[8px] font-black text-black/30 dark:text-white/20 uppercase">{t('week')}</span>
          </div>
          {['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => (
            <div key={d} className="py-3 text-center">
              <span className="text-[9px] font-black text-black/40 dark:text-white/40 uppercase tracking-widest">{t(d as any)}</span>
            </div>
          ))}
        </div>

        <div className="divide-y divide-black/5 dark:divide-white/5">
          {calendarData.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-cols-[40px_repeat(7,1fr)] min-h-[95px]">
              <div className="flex items-center justify-center border-r border-black/5 dark:border-white/5 bg-slate-50/30 dark:bg-slate-900/30">
                <span className="text-[10px] font-black text-black/20 dark:text-white/10 italic">{getISOWeek(week[0].date)}</span>
              </div>
              
              {week.map((day, dIdx) => {
                const dStr = toLocalDateStr(day.date);
                const isSelected = isMultiSelectMode ? selectedDates.has(dStr) : dStr === selectedDateStr;
                const isToday = dStr === toLocalDateStr(new Date());
                const dayJobs = jobs.filter(j => j.date === dStr);
                const hasAlarmOnDay = dayJobs.some(j => j.hasAlarm);

                return (
                  <button key={dIdx} onClick={() => handleDayClick(dStr)} className={`relative flex flex-col items-center justify-start p-1.5 transition-all outline-none ${isSelected ? 'bg-orange-500/10' : 'active:bg-slate-50 dark:active:bg-white/5'} ${!day.currentMonth ? 'opacity-20' : ''}`}>
                    <div className="flex items-center gap-1 mb-1.5">
                      <span className={`text-[10px] font-black h-6 w-6 flex items-center justify-center rounded-lg transition-colors ${isToday ? 'bg-black dark:bg-white text-white dark:text-black' : isSelected ? 'text-orange-600 font-black' : 'text-black dark:text-white/60'}`}>
                        {day.date.getDate()}
                      </span>
                      {hasAlarmOnDay && <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.6)]"></div>}
                    </div>
                    <div className="w-full flex flex-col gap-0.5 overflow-hidden">
                      {dayJobs.slice(0, 3).map(job => {
                        const site = sites.find(s => s.id === job.siteId);
                        return (
                          <div key={job.id} className={`text-[6px] px-1 py-0.5 rounded-[4px] font-black truncate text-white uppercase flex items-center gap-0.5 shadow-sm ${job.status === 'completed' ? 'bg-slate-800' : 'bg-[#e35617]'}`}>
                            {job.hasAlarm && <AlarmClockIcon className="w-1.5 h-1.5" strokeWidth={4} />}
                            {site?.name || 'Site'}
                          </div>
                        );
                      })}
                      {dayJobs.length > 3 && <div className="text-[5px] text-center font-black text-black/20 dark:text-white/20">+{dayJobs.length - 3}</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4 pb-20">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-[10px] font-black text-black/40 dark:text-white/40 uppercase tracking-[0.2em]">
            {isMultiSelectMode ? t('scheduleMulti').replace('{count}', selectedDates.size.toString()) : new Date(selectedDateStr).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'fr-FR', { day: 'numeric', month: 'long' })}
          </h3>
          {(isMultiSelectMode ? selectedDates.size > 0 : true) && (
            <button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 bg-[#e35617] text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all shadow-lg shadow-[#e35617]/20">
              <PlusIcon className="w-4 h-4" strokeWidth={3} /> {t('schedule')}
            </button>
          )}
        </div>
        
        {!isMultiSelectMode && (
          jobsForSelectedDate.length > 0 ? (
            <div className="space-y-3">
              {jobsForSelectedDate.map(job => {
                const site = sites.find(s => s.id === job.siteId);
                const techNames = job.techniciansNames || job.technicians.map(t => `${t.firstName} ${t.lastName}`).join(', ');
                return (
                  <div key={job.id} onClick={() => onSelectJob(job.id)} className="bg-white dark:bg-[#0d1526] p-5 rounded-[28px] shadow-sm border border-black/5 dark:border-white/5 flex items-center justify-between active:scale-[0.98] transition-all group">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-black text-black dark:text-white text-sm tracking-tight truncate">{site?.name || 'Site Inconnu'}</h4>
                        {job.hasAlarm && <AlarmClockIcon className="w-4 h-4 text-red-500 animate-bounce" strokeWidth={3} />}
                      </div>
                      <p className="text-[9px] text-black/40 dark:text-white/30 font-bold uppercase tracking-widest mt-1">
                        {site?.capacitykWp} kWp • {techNames || t('noIntervention')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <button onClick={(e) => toggleAlarm(e, job)} className={`p-2.5 rounded-xl transition-all active:scale-90 border ${job.hasAlarm ? 'bg-red-50 dark:bg-red-900/20 text-red-500 border-red-100 dark:border-red-900/30' : 'bg-slate-50 dark:bg-white/5 text-black/20 dark:text-white/10 border-transparent'}`}>
                        <BellIcon className="w-4.5 h-4.5" strokeWidth={3} />
                      </button>
                      <span className={`px-4 py-2 rounded-xl text-[8px] font-black uppercase tracking-widest whitespace-nowrap shadow-sm ${job.status === 'completed' ? 'bg-slate-900 text-white' : 'bg-[#e35617] text-white'}`}>
                        {job.status === 'completed' ? t('conforming') : t('completedVisits')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-14 flex flex-col items-center justify-center bg-white dark:bg-[#0d1526] rounded-[40px] border-2 border-dashed border-black/5 dark:border-white/5">
              <div className="w-16 h-16 bg-slate-50 dark:bg-white/5 rounded-full flex items-center justify-center mb-4"><CalendarIcon className="w-8 h-8 opacity-10" /></div>
              <p className="text-black/20 dark:text-white/20 text-[10px] font-black uppercase tracking-widest">{t('freeDay')}</p>
            </div>
          )
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 dark:bg-black/90 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0d1526] w-full max-w-md rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl animate-in slide-in-from-bottom duration-300 border-t border-white/5 sm:border border-white/5">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="font-black text-xl uppercase tracking-tight text-black dark:text-white">{t('schedule')}</h3>
                {isMultiSelectMode && <p className="text-[10px] font-black text-orange-500 uppercase mt-1">{selectedDates.size} dates sélectionnées</p>}
              </div>
              <button onClick={() => setShowAddModal(false)} className="bg-slate-100 dark:bg-slate-800 text-black/40 dark:text-white/40 p-3 rounded-2xl active:scale-90 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="3"><path d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="space-y-3 max-h-[50vh] overflow-y-auto no-scrollbar pb-4">
              {sites.map(site => (
                <button 
                  key={site.id} 
                  onClick={() => {
                    if (isMultiSelectMode) handleScheduleMulti(site.id);
                    else { onScheduleJob(site.id, selectedDateStr); setShowAddModal(false); }
                  }} 
                  className="w-full p-5 rounded-3xl bg-slate-50 dark:bg-white/5 border border-black/5 dark:border-white/5 text-left active:bg-orange-50 dark:active:bg-orange-900/10 transition-all flex items-center justify-between group"
                >
                  <div className="flex-1">
                    <div className="font-black text-black dark:text-white text-sm tracking-tight uppercase">{site.name}</div>
                    <div className="text-[9px] text-black/30 dark:text-white/30 font-bold uppercase truncate mt-0.5">{site.address}</div>
                  </div>
                  <div className="bg-black dark:bg-[#e35617] text-white p-2.5 rounded-xl group-hover:scale-110 transition-transform"><PlusIcon className="w-4 h-4" /></div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[200] flex items-center justify-center animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 p-10 rounded-[40px] shadow-2xl flex flex-col items-center gap-6">
            <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-[10px] font-black uppercase tracking-widest dark:text-white">{t('processing')}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlanningView;
