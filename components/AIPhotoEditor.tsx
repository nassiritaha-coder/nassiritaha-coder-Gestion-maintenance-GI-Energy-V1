
import React, { useState } from 'react';
import { MaintenancePhoto } from '../types';
import { editMaintenanceImage } from '../services/geminiService';
import { CheckIcon, ChevronLeft, ZapIcon, RadioIcon, SaveIcon, TrashIcon } from './Icons';

interface Props {
  photo: MaintenancePhoto;
  onSave: (newUrl: string) => void;
  onClose: () => void;
  lang: string;
}

const AIPhotoEditor: React.FC<Props> = ({ photo, onSave, onClose, lang }) => {
  const [prompt, setPrompt] = useState('');
  const [processing, setProcessing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleEdit = async () => {
    if (!prompt.trim()) return;
    setProcessing(true);
    const result = await editMaintenanceImage(photo.url, prompt);
    if (result) {
      setPreviewUrl(result);
    } else {
      alert("L'édition IA a échoué. Veuillez réessayer.");
    }
    setProcessing(false);
  };

  return (
    <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[150] flex flex-col p-6 animate-in fade-in duration-300">
      <header className="flex items-center justify-between mb-8">
        <button onClick={onClose} className="p-3 bg-white/5 rounded-2xl text-white active:scale-90"><ChevronLeft className="w-6 h-6" /></button>
        <div className="text-center">
          <h2 className="text-sm font-black text-orange-500 uppercase tracking-[0.2em]">Studio IA Maintenance</h2>
          <p className="text-[9px] text-white/40 uppercase font-bold tracking-widest mt-1">Édition Nano Banana 2.5</p>
        </div>
        <div className="w-12 h-12 flex items-center justify-center">
          <ZapIcon className="w-6 h-6 text-orange-500 animate-pulse" />
        </div>
      </header>

      <main className="flex-1 flex flex-col gap-6 min-h-0">
        <div className="flex-1 relative rounded-[40px] overflow-hidden border border-white/10 bg-black shadow-2xl">
          <img src={previewUrl || photo.url} className="w-full h-full object-contain" alt="Preview" />
          {processing && (
            <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-4">
              <div className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-[10px] font-black uppercase text-white tracking-[0.3em] animate-pulse">Retouche IA en cours...</p>
            </div>
          )}
          {previewUrl && !processing && (
            <div className="absolute top-6 left-6 bg-orange-500 text-black text-[8px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest shadow-lg">Généré par IA</div>
          )}
        </div>

        {!previewUrl ? (
          <div className="bg-white/5 p-6 rounded-[38px] border border-white/5 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 px-2">
              <RadioIcon className="w-5 h-5 text-orange-500" />
              <label className="text-[10px] font-black text-white/60 uppercase tracking-widest">Décrivez la modification</label>
            </div>
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ex: 'Ajoute un filtre technique', 'Améliore la visibilité des câbles', 'Surligne la zone endommagée'..."
              className="w-full h-24 bg-black/40 border border-white/10 rounded-2xl p-4 text-white text-xs font-medium outline-none focus:ring-2 focus:ring-orange-500 transition-all resize-none"
            />
            <button 
              onClick={handleEdit}
              disabled={processing || !prompt.trim()}
              className="w-full bg-orange-500 disabled:bg-white/10 disabled:text-white/20 text-black font-black py-5 rounded-2xl flex items-center justify-center gap-3 uppercase text-[11px] tracking-widest transition-all active:scale-95 shadow-2xl shadow-orange-500/20"
            >
              <ZapIcon className="w-5 h-5" /> Appliquer la retouche
            </button>
          </div>
        ) : (
          <div className="flex gap-4">
            <button 
              onClick={() => setPreviewUrl(null)}
              className="flex-1 bg-white/5 text-white/60 font-black py-5 rounded-2xl uppercase text-[10px] tracking-widest active:scale-95"
            >
              <TrashIcon className="w-4 h-4 mx-auto mb-1" /> Recommencer
            </button>
            <button 
              onClick={() => onSave(previewUrl)}
              className="flex-[2] bg-orange-500 text-black font-black py-5 rounded-2xl uppercase text-[10px] tracking-[0.2em] shadow-xl flex items-center justify-center gap-3 active:scale-95"
            >
              <SaveIcon className="w-5 h-5" /> Sauvegarder l'image IA
            </button>
          </div>
        )}
      </main>

      <footer className="pt-6 text-center">
        <p className="text-[8px] text-white/10 font-black uppercase tracking-[0.5em]">GI ENERGY - AI CORE SYSTEM v2.5</p>
      </footer>
    </div>
  );
};

export default AIPhotoEditor;
