
import React, { useState, useEffect } from 'react';
// Fix: Import WeatherData from geminiService as weatherService.ts does not exist
import { WeatherData } from '../services/geminiService';

interface Props {
  address: string;
}

const WeatherWidget: React.FC<Props> = ({ address }) => {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const fetchWeather = async () => {
      setLoading(true);
      try {
        // Fix: Use dynamic import from geminiService where getWeatherForSite is defined
        const data = await import('../services/geminiService').then(m => m.getWeatherForSite(address));
        if (mounted) {
          setWeather(data);
          setLoading(false);
        }
      } catch (err) {
        if (mounted) setLoading(false);
      }
    };

    if (address) fetchWeather();
    return () => { mounted = false; };
  }, [address]);

  if (loading) {
    return (
      <div className="bg-slate-50 rounded-[32px] p-6 animate-pulse flex items-center justify-between border border-black/5">
        <div className="space-y-2">
          <div className="h-4 w-24 bg-black/10 rounded-full"></div>
          <div className="h-8 w-16 bg-black/10 rounded-full"></div>
        </div>
        <div className="w-12 h-12 bg-black/10 rounded-full"></div>
      </div>
    );
  }

  if (!weather) return null;

  const getIcon = (condition: string) => {
    const c = condition.toLowerCase();
    if (c.includes('soleil') || c.includes('clair')) return '☀️';
    if (c.includes('nuage')) return '☁️';
    if (c.includes('pluie') || c.includes('averse')) return '🌧️';
    if (c.includes('orage')) return '⛈️';
    return '⛅';
  };

  return (
    <div className="bg-white rounded-[32px] p-6 shadow-sm border border-black/5 flex items-center justify-between relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-24 h-24 bg-orange-50/50 rounded-bl-full -mr-8 -mt-8 -z-0"></div>
      
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] font-black text-black/40 uppercase tracking-widest">Météo Locale</span>
          <a href={weather.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[8px] font-bold text-orange-500 hover:underline">Sources</a>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-black text-black tracking-tighter">{weather.temperature}</span>
          <span className="text-xs font-bold text-black/60 capitalize">{weather.condition}</span>
        </div>
        <div className="flex gap-4 mt-2">
            <div className="flex items-center gap-1">
                <span className="text-[10px] opacity-40">💧</span>
                <span className="text-[10px] font-black text-black/40">{weather.humidity}</span>
            </div>
            <div className="flex items-center gap-1">
                <span className="text-[10px] opacity-40">💨</span>
                <span className="text-[10px] font-black text-black/40">{weather.wind}</span>
            </div>
        </div>
      </div>

      <div className="text-4xl filter drop-shadow-lg transform group-hover:scale-110 transition-transform duration-500">
        {getIcon(weather.condition)}
      </div>
    </div>
  );
};

export default WeatherWidget;
