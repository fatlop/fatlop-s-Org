
import React, { useEffect, useRef, useState } from 'react';

interface Track {
  id: string;
  title: string;
  url: string;
  category: 'mantra' | 'himno' | 'intro';
}

interface AudioPlayerProps {
  isPlaying: boolean;
  onToggle: () => void;
  mode: 'mantra' | 'himno' | 'intro';
  onModeChange: (mode: 'mantra' | 'himno' | 'intro') => void;
}

const PLAYLIST: Track[] = [
  { id: 't1', title: 'Mantra del Rancho', category: 'mantra', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3' },
  { id: 't2', title: 'Resonancia Júpiter', category: 'himno', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: 't4', title: 'Sintonía FATI', category: 'mantra', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
];

const AudioPlayer: React.FC<AudioPlayerProps> = ({ isPlaying, onToggle }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio(PLAYLIST[currentIdx].url);
      audioRef.current.volume = 0.25;
      audioRef.current.loop = true;
    } else {
      audioRef.current.src = PLAYLIST[currentIdx].url;
      audioRef.current.load();
      if (isPlaying) {
        audioRef.current.play().catch(e => console.warn("Audio block:", e));
      }
    }
  }, [currentIdx]);

  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.play().catch(() => {
        console.log("Esperando interacción para iniciar radio...");
      });
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (audioRef.current) {
      if (!isPlaying) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    }
    onToggle();
  };

  const nextTrack = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIdx(i => (i + 1) % PLAYLIST.length);
  };

  const prevTrack = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIdx(i => (i - 1 + PLAYLIST.length) % PLAYLIST.length);
  };

  return (
    <div className="fixed bottom-8 left-10 z-[110] flex items-center gap-5 bg-black/80 backdrop-blur-3xl border border-white/5 rounded-[2rem] p-3 pl-8 pr-6 shadow-2xl hover:border-cyan-500/20 group transition-all animate-fade-in">
      <div className="flex flex-col">
        <div className="flex items-center gap-2 mb-1">
          <div className={`w-1 h-1 rounded-full ${isPlaying ? 'bg-cyan-500 animate-pulse' : 'bg-zinc-800'}`}></div>
          <span className="text-[7px] font-orbitron text-cyan-600 uppercase tracking-[0.4em] leading-none font-bold">Radio iBio</span>
        </div>
        <span className="text-[9px] font-bold text-white uppercase tracking-widest truncate w-24 md:w-40">{PLAYLIST[currentIdx].title}</span>
      </div>
      <div className="flex items-center gap-3">
        <button onClick={prevTrack} className="p-2 text-zinc-700 hover:text-cyan-400 transition-all active:scale-90">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6L18 18V6z"/></svg>
        </button>
        <button onClick={handleToggle} className={`w-14 h-14 rounded-[1.2rem] flex items-center justify-center transition-all duration-500 shadow-xl active:scale-90 ${isPlaying ? 'bg-white text-black' : 'bg-cyan-600 text-black hover:bg-cyan-500'}`}>
          {isPlaying ? (
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>
          ) : (
            <svg className="w-6 h-6 ml-1" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          )}
        </button>
        <button onClick={nextTrack} className="p-2 text-zinc-700 hover:text-cyan-400 transition-all active:scale-90">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M6 18l8.5-6L6 6zM16 6v12h2V6z"/></svg>
        </button>
      </div>
    </div>
  );
};

export default AudioPlayer;
