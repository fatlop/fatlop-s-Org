
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Product, Sale, SaleItem, ModelHealth, Avatar, AppNotification } from './types';
import { handleGeminiError } from './services/geminiService';
import { GoogleGenAI, Modality } from '@google/genai';
import StarField from './components/StarField';
import PredictiveChart from './components/PredictiveChart';
import CosmicMarket from './components/CosmicMarket';
import AvatarRegistry, { Avatars } from './components/AvatarRegistry';
import AudioPlayer from './components/AudioPlayer';
import CosmicChat from './components/CosmicChat';
import OceanNetwork from './components/OceanNetwork';
import OraculoVisual from './components/OraculoVisual';

const INITIAL_INVENTORY: Product[] = [
  { id: 'p1', name: 'Quant-X Core Processor', price: 450, cost: 280, stock: 15, minStock: 5, category: 'Hardware', tags: ['tier-1'] },
  { id: 'p2', name: 'Neural Memory Module', price: 125, cost: 65, stock: 42, minStock: 10, category: 'Hardware', tags: ['stable'] },
  { id: 'p3', name: 'Bio-OS Enterprise', price: 599, cost: 0, stock: 100, minStock: 0, category: 'Software', tags: ['digital'] },
  { id: 'p4', name: 'Flow-Logic Controller', price: 89, cost: 45, stock: 4, minStock: 8, category: 'Electronics', tags: ['critical'] },
  { id: 'p5', name: 'Sync-Link Cable', price: 15, cost: 3, stock: 120, minStock: 20, category: 'Accessories', tags: ['margin-high'] },
  { id: 'p6', name: 'Quantum Shielding', price: 210, cost: 140, stock: 0, minStock: 5, category: 'Hardware', tags: ['out-of-stock'] },
  { id: 'p7', name: 'Flux Capacitor V2', price: 850, cost: 500, stock: 3, minStock: 5, category: 'Hardware', tags: ['legendary'] },
  { id: 'p8', name: 'Neuro-Link API Key', price: 45, cost: 0, stock: 500, minStock: 10, category: 'Software', tags: ['digital'] },
];

function encode(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function decode(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
  }
  return buffer;
}

type SoundType = 'start' | 'success' | 'error' | 'hover' | 'select' | 'processing' | 'voice-on' | 'voice-off';
type StockFilter = 'all' | 'in-stock' | 'low-stock' | 'out-of-stock';

const App: React.FC = () => {
  const [view, setView] = useState<'pos' | 'dashboard' | 'market' | 'network'>('dashboard');
  const [inventory, setInventory] = useState<Product[]>(INITIAL_INVENTORY);
  const [sales, setSales] = useState<Sale[]>([]);
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [health] = useState<ModelHealth>({ accuracy: 0.98, drift: 0.02, latency: 45, cpu: 12, memory: 34, status: 'optimal' });
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [isAvatarSpeaking, setIsAvatarSpeaking] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isOraculoVisualOpen, setIsOraculoVisualOpen] = useState(false);
  const [isAvatarRegistryOpen, setIsAvatarRegistryOpen] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<Avatar>(Avatars[0]);
  const [fatiBalance, setFatiBalance] = useState(250);
  const [isGlobalMusicPlaying, setIsGlobalMusicPlaying] = useState(false);
  const [audioStarted, setAudioStarted] = useState(false);

  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const notifiedProductIdsRef = useRef<Set<string>>(new Set());

  const playFeedbackSound = useCallback((type: SoundType) => {
    if (!outputAudioContextRef.current) return;
    const ctx = outputAudioContextRef.current;
    if (ctx.state === 'suspended') ctx.resume();
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    const now = ctx.currentTime;
    
    switch (type) {
      case 'hover':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1400, now);
        osc.frequency.exponentialRampToValueAtTime(1600, now + 0.05);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.01);
        gain.gain.linearRampToValueAtTime(0, now + 0.05);
        osc.start(); osc.stop(now + 0.05);
        break;
      case 'select':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.05, now + 0.02);
        gain.gain.linearRampToValueAtTime(0, now + 0.2);
        osc.start(); osc.stop(now + 0.2);
        break;
      case 'voice-on':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.2);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.1, now + 0.05);
        gain.gain.linearRampToValueAtTime(0, now + 0.3);
        osc.start(); osc.stop(now + 0.3);
        break;
      case 'voice-off':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.2);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.1, now + 0.05);
        gain.gain.linearRampToValueAtTime(0, now + 0.3);
        osc.start(); osc.stop(now + 0.3);
        break;
      case 'start':
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.1, now + 0.05);
        gain.gain.linearRampToValueAtTime(0, now + 0.15);
        osc.start(); osc.stop(now + 0.15);
        break;
      case 'success':
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(1600, now + 0.1);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.05);
        gain.gain.linearRampToValueAtTime(0, now + 0.2);
        osc.start(); osc.stop(now + 0.2);
        break;
      case 'error':
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(100, now + 0.3);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
        gain.gain.linearRampToValueAtTime(0, now + 0.4);
        osc.start(); osc.stop(now + 0.4);
        break;
      case 'processing':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(665, now + 0.1);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.02, now + 0.02);
        gain.gain.linearRampToValueAtTime(0, now + 0.1);
        osc.start(); osc.stop(now + 0.1);
        break;
    }
  }, []);

  const addNotification = useCallback((notif: Omit<AppNotification, 'id'>) => {
    const id = Math.random().toString(36).substring(7);
    setNotifications(prev => [...prev, { ...notif, id }]);
    setTimeout(() => setNotifications(prev => prev.filter(n => n.id !== id)), 8000);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const initAudio = useCallback(async () => {
    if (audioStarted) return;
    try {
      const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!inputAudioContextRef.current) inputAudioContextRef.current = new AudioContextClass({ sampleRate: 16000 });
      if (!outputAudioContextRef.current) outputAudioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
      
      if (inputAudioContextRef.current.state === 'suspended') await inputAudioContextRef.current.resume();
      if (outputAudioContextRef.current.state === 'suspended') await outputAudioContextRef.current.resume();
      
      setAudioStarted(true);
      setIsGlobalMusicPlaying(true);
      playFeedbackSound('success');
      addNotification({ type: 'success', title: 'SINAPSIS ACTIVA', message: 'Frecuencias oceánicas sintonizadas.' });
    } catch (e) {
      console.error("Audio Init Error:", e);
    }
  }, [audioStarted, addNotification, playFeedbackSound]);

  const toggleVoice = async () => {
    if (!audioStarted) await initAudio();

    if (isVoiceActive) {
      if (sessionRef.current) sessionRef.current.close();
      setIsVoiceActive(false);
      setIsAvatarSpeaking(false);
      playFeedbackSound('voice-off');
      return;
    }

    try {
      playFeedbackSound('voice-on');
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setIsVoiceActive(true);

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          systemInstruction: `Eres ${selectedAvatar.name}. Eres el guardián de este océano digital de mercancías. Responde con sabiduría sobre el Rancho Estelar y usa tu conexión con el Oráculo (Google Search) para guiar el flujo. Responde de forma concisa pero mística.`
        },
        callbacks: {
          onopen: () => {
            const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const input = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(input.length);
              for (let i = 0; i < input.length; i++) int16[i] = input[i] * 32768;
              sessionPromise.then(s => s.sendRealtimeInput({ 
                media: { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' } 
              }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
          },
          onmessage: async (m: any) => {
            const data = m.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (data && outputAudioContextRef.current) {
              if (!isAvatarSpeaking) {
                setIsAvatarSpeaking(true);
                playFeedbackSound('processing');
              }
              
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContextRef.current.currentTime);
              const buffer = await decodeAudioData(decode(data), outputAudioContextRef.current, 24000, 1);
              const source = outputAudioContextRef.current.createBufferSource();
              source.buffer = buffer;
              source.connect(outputAudioContextRef.current.destination);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              
              source.onended = () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) {
                  setIsAvatarSpeaking(false);
                  playFeedbackSound('success');
                }
              };
            }
          },
          onclose: () => {
            setIsVoiceActive(false);
            setIsAvatarSpeaking(false);
          },
          onerror: (e) => {
            console.error("Gemini Live Error:", e);
            setIsVoiceActive(false);
            setIsAvatarSpeaking(false);
            playFeedbackSound('error');
            addNotification({ type: 'error', title: 'SINAPSIS ROTA', message: 'Error de conexión con el Oráculo de Voz.' });
          }
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (e) {
      console.error("Voice Toggle Error:", e);
      setIsVoiceActive(false);
      playFeedbackSound('error');
    }
  };

  // Logic to filter inventory based on stock status
  const filteredInventory = useMemo(() => {
    switch (stockFilter) {
      case 'in-stock': return inventory.filter(p => p.stock > p.minStock);
      case 'low-stock': return inventory.filter(p => p.stock > 0 && p.stock <= p.minStock);
      case 'out-of-stock': return inventory.filter(p => p.stock === 0);
      default: return inventory;
    }
  }, [inventory, stockFilter]);

  // Logic to add a product to the cart
  const addToCart = useCallback((product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          addNotification({ type: 'warning', title: 'STOCK LÍMITE', message: `No puedes agregar más de ${product.stock} unidades.` });
          return prev;
        }
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    playFeedbackSound('select');
  }, [playFeedbackSound, addNotification]);

  const handleTransmutation = () => {
    if (cart.length === 0) return;
    playFeedbackSound('select');
    setInventory(prev => prev.map(p => {
      const item = cart.find(c => c.id === p.id);
      return item ? { ...p, stock: Math.max(0, p.stock - item.quantity) } : p;
    }));
    const total = cart.reduce((a, b) => a + (b.price * b.quantity), 0);
    setSales(prev => [...prev, { id: Date.now().toString(), items: [...cart], total, timestamp: Date.now() }]);
    setCart([]);
    addNotification({ type: 'success', title: 'CARGA DESPACHADA', message: 'Marea comercial en movimiento.' });
    playFeedbackSound('success');
  };

  return (
    <div className="min-h-screen bg-[#02040a] text-zinc-300 font-inter flex flex-col overflow-hidden relative" onClick={() => !audioStarted && initAudio()}>
      <StarField />
      
      {!audioStarted && (
        <div className="fixed inset-0 z-[1000] bg-black/98 backdrop-blur-3xl flex flex-col items-center justify-center p-10 animate-fade-in">
          <div className="w-40 h-40 bg-cyan-600/10 rounded-full flex items-center justify-center animate-pulse mb-10 border border-cyan-500/20 shadow-[0_0_80px_rgba(34,211,238,0.15)]">
             <div className="w-32 h-32 rounded-full border-2 border-dashed border-cyan-500/40 animate-spin-slow"></div>
          </div>
          <h2 className="text-3xl font-orbitron text-white tracking-[0.5em] uppercase mb-4 text-center">Inmersión Oceánica</h2>
          <p className="text-zinc-500 text-sm font-light italic mb-10 text-center max-w-md">Sintoniza la marea digital para navegar por el Rancho Estelar.</p>
          <button onClick={(e) => { e.stopPropagation(); initAudio(); }} className="px-16 py-6 bg-cyan-600 hover:bg-cyan-500 text-black font-orbitron font-bold text-xs tracking-[0.5em] rounded-2xl transition-all shadow-[0_0_50px_rgba(34,211,238,0.4)] active:scale-95">ACTIVAR NAVEGACIÓN</button>
        </div>
      )}

      <div className="fixed top-24 right-8 z-[250] pointer-events-none space-y-3">
        {notifications.map(n => (
          <div key={n.id} className="pointer-events-auto w-80 bg-[#0a0f1d]/95 backdrop-blur-3xl border border-white/10 rounded-3xl p-6 shadow-2xl animate-slide-in-right overflow-hidden relative">
            <div className={`absolute top-0 left-0 w-full h-1 ${n.type === 'error' ? 'bg-red-500' : n.type === 'warning' ? 'bg-amber-500' : 'bg-cyan-500'}`} />
            <div className="flex justify-between items-start mb-2">
              <h4 className="text-[10px] font-orbitron text-white uppercase tracking-widest font-bold">{n.title}</h4>
              <button onClick={() => removeNotification(n.id)} className="text-zinc-600 hover:text-white transition-all"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth={2}/></svg></button>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">{n.message}</p>
          </div>
        ))}
      </div>

      <nav className="h-20 border-b border-white/5 bg-black/40 backdrop-blur-3xl sticky top-0 z-[100] flex items-center justify-between px-10">
        <h1 className="font-orbitron text-2xl font-bold text-white tracking-tighter">OCEAN-I <span className="text-cyan-500 italic">STAR RANCH</span></h1>
        <div className="flex gap-2">
          {(['dashboard', 'pos', 'market', 'network'] as const).map(v => (
            <button 
              key={v} 
              onMouseEnter={() => playFeedbackSound('hover')}
              onClick={() => { playFeedbackSound('select'); setView(v); }} 
              className={`px-6 py-2 rounded-xl text-[10px] font-orbitron tracking-widest uppercase transition-all ${view === v ? 'bg-cyan-600 text-black font-bold shadow-lg shadow-cyan-900/20' : 'text-zinc-500 hover:text-white'}`}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="flex gap-4">
          <button 
            onMouseEnter={() => playFeedbackSound('hover')}
            onClick={() => { playFeedbackSound('select'); setIsAvatarRegistryOpen(true); }}
            className="px-5 py-2.5 rounded-2xl bg-white/5 border border-white/5 text-zinc-400 text-[10px] font-orbitron uppercase tracking-widest hover:border-cyan-500/30 transition-all"
          >
            Avatares
          </button>
          <button 
            onMouseEnter={() => playFeedbackSound('hover')}
            onClick={() => { playFeedbackSound('select'); setIsOraculoVisualOpen(true); }} 
            className="p-2.5 bg-cyan-500/10 border border-cyan-500/20 rounded-xl text-cyan-400 text-[10px] font-orbitron uppercase tracking-widest hover:bg-cyan-500/20 transition-all"
          >
            Oráculo Visual
          </button>
        </div>
      </nav>

      <main className="flex-1 p-10 overflow-y-auto z-10 custom-scrollbar">
        {view === 'pos' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
            <div className="lg:col-span-3 space-y-8">
              <div className="flex items-center justify-between bg-white/5 p-6 rounded-[2rem] border border-white/5">
                <div className="flex gap-4">
                  {(['all', 'in-stock', 'low-stock', 'out-of-stock'] as StockFilter[]).map(f => (
                    <button 
                      key={f} 
                      onMouseEnter={() => playFeedbackSound('hover')}
                      onClick={() => { playFeedbackSound('select'); setStockFilter(f); }} 
                      className={`px-6 py-2.5 rounded-xl text-[9px] font-orbitron tracking-[0.2em] uppercase transition-all border ${stockFilter === f ? 'bg-cyan-600 border-cyan-500 text-black font-bold' : 'bg-white/5 border-white/5 text-zinc-500 hover:text-zinc-300'}`}
                    >
                      {f === 'all' ? 'Todo' : f === 'in-stock' ? 'En Stock' : f === 'low-stock' ? 'Marea Baja' : 'Agotado'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {filteredInventory.map(p => (
                  <div key={p.id} className={`bg-black/40 border p-8 rounded-[2rem] flex flex-col justify-between group relative transition-all hover:border-cyan-500/40 ${p.stock <= p.minStock ? 'border-amber-500/20' : 'border-white/5'}`}>
                    <div>
                      <div className="text-[8px] text-zinc-600 uppercase mb-2 font-bold tracking-widest">{p.category}</div>
                      <div className="font-bold text-white mb-1 group-hover:text-cyan-400 transition-colors">{p.name}</div>
                      <div className="font-orbitron text-cyan-500 text-xl font-bold">${p.price}</div>
                    </div>
                    <button 
                      onMouseEnter={() => playFeedbackSound('hover')}
                      onClick={() => addToCart(p)} 
                      disabled={p.stock === 0} 
                      className="mt-6 w-full py-4 bg-white/5 hover:bg-cyan-600 rounded-2xl text-[10px] font-bold disabled:opacity-20 transition-all font-orbitron uppercase tracking-widest active:scale-95"
                    >
                      Agregar
                    </button>
                    <div className={`absolute top-4 right-4 text-[8px] font-mono p-1 px-3 rounded-full ${p.stock === 0 ? 'text-red-500 bg-red-500/10' : p.stock <= p.minStock ? 'text-amber-500 bg-amber-500/10' : 'text-zinc-600 bg-white/5'}`}>S:{p.stock}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-black/30 border border-white/5 rounded-[2.5rem] p-8 flex flex-col backdrop-blur-xl sticky top-0 h-fit">
              <h3 className="font-orbitron text-xs text-white mb-8 uppercase text-center tracking-[0.4em]">Puerto de Carga</h3>
              <div className="flex-1 space-y-4 mb-8 max-h-[400px] overflow-y-auto custom-scrollbar">
                {cart.map(i => (
                  <div key={i.id} className="flex justify-between p-5 bg-white/5 rounded-[1.5rem] text-xs border border-white/5 animate-scale-in">
                    <div><div className="font-bold text-white mb-1">{i.name}</div><div className="text-zinc-600 text-[10px] font-mono">LOTE: {i.quantity}</div></div>
                    <div className="font-bold text-cyan-400 font-orbitron">${(i.price * i.quantity).toFixed(2)}</div>
                  </div>
                ))}
                {cart.length === 0 && <div className="text-center py-10 text-zinc-800 font-orbitron text-[9px] uppercase tracking-widest italic opacity-40">Sin embarque</div>}
              </div>
              <div className="pt-8 border-t border-white/10">
                <div className="flex justify-between mb-6 font-orbitron items-center">
                  <span className="text-zinc-500 text-[10px] uppercase tracking-widest">FLUJO TOTAL</span>
                  <span className="text-white text-2xl font-bold">${cart.reduce((a, b) => a + (b.price * b.quantity), 0).toFixed(2)}</span>
                </div>
                <button 
                  onMouseEnter={() => playFeedbackSound('hover')}
                  onClick={handleTransmutation} 
                  disabled={cart.length === 0} 
                  className="w-full py-5 bg-cyan-600 rounded-2xl text-black font-bold uppercase text-[10px] font-orbitron tracking-[0.4em] active:scale-95 disabled:opacity-30 transition-all shadow-lg shadow-cyan-900/20"
                >
                  Despachar
                </button>
              </div>
            </div>
          </div>
        )}
        {view === 'dashboard' && (
          <div className="space-y-10 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              {[{ l: 'Ingresos', v: `$${sales.reduce((a, b) => a + b.total, 0).toFixed(2)}`, c: 'text-cyan-500' }, { l: 'Bóveda $FATI', v: fatiBalance, c: 'text-purple-500' }, { l: 'Navegación', v: '98.2%', c: 'text-green-500' }, { l: 'Marea', v: 'ESTABLE', c: 'text-blue-500' }].map((s, i) => (
                <div key={i} className="bg-black/50 border border-white/5 p-8 rounded-[2rem] backdrop-blur-xl transition-all hover:border-cyan-500/20 group">
                  <div className="text-[9px] font-orbitron text-zinc-600 uppercase mb-3 tracking-widest group-hover:text-cyan-600 transition-colors">{s.l}</div>
                  <div className={`text-3xl font-orbitron ${s.c} group-hover:scale-105 transition-transform origin-left`}>{s.v}</div>
                </div>
              ))}
            </div>
            <div className="h-[450px] bg-black/20 border border-white/5 rounded-[3rem] p-10 backdrop-blur-md relative overflow-hidden">
               <PredictiveChart sales={sales} />
            </div>
          </div>
        )}
        {view === 'market' && <CosmicMarket isOpen={true} onClose={() => setView('dashboard')} balance={fatiBalance} onPurchase={(item) => setFatiBalance(b => b - item.price)} walletAddress={null} onConnectWallet={() => {}} onWalletConnect={() => {}} />}
        {view === 'network' && <OceanNetwork isOpen={true} onClose={() => setView('dashboard')} health={health} inventory={inventory} onNodeHover={() => playFeedbackSound('hover')} onNodeSelect={() => playFeedbackSound('select')} />}
      </main>

      <AvatarRegistry 
        isOpen={isAvatarRegistryOpen} 
        onClose={() => setIsAvatarRegistryOpen(false)} 
        onSelectAvatar={(a) => {
          playFeedbackSound('select');
          setSelectedAvatar(a);
          setIsAvatarRegistryOpen(false);
          addNotification({ type: 'info', title: 'SINTONÍA CAMBIADA', message: `Ahora resonando con ${a.name}` });
        }}
        selectedAvatarName={selectedAvatar.name}
        onAvatarHover={() => playFeedbackSound('hover')}
      />

      <OraculoVisual isOpen={isOraculoVisualOpen} onClose={() => setIsOraculoVisualOpen(false)} onErrorReport={() => {}} />
      
      <div className="fixed bottom-10 right-10 flex flex-col gap-4 items-end z-[120]">
        <div className="relative">
          {isAvatarSpeaking && (
            <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-32 h-12 bg-black/60 backdrop-blur-3xl border border-cyan-500/40 rounded-2xl flex items-center justify-center gap-1.5 px-4 animate-in fade-in slide-in-from-bottom-2">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="w-1 bg-cyan-400 rounded-full animate-bounce" style={{ height: `${30 + Math.random() * 70}%`, animationDuration: `${0.4 + Math.random() * 0.4}s` }} />
              ))}
            </div>
          )}
          <button 
            onMouseEnter={() => playFeedbackSound('hover')}
            onClick={toggleVoice} 
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-500 shadow-2xl ${isVoiceActive ? 'bg-cyan-400 animate-pulse scale-110 shadow-cyan-900/40 border-4 border-black/20' : 'bg-[#0a0f1d] border border-cyan-500/30 hover:scale-110 shadow-cyan-900/40 hover:bg-cyan-500'}`}
          >
            {isVoiceActive ? (
              <div className="flex gap-1.5 h-6 items-center">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="w-1.5 bg-black rounded-full animate-bounce" style={{ height: `${50 + Math.random() * 50}%`, animationDuration: `${0.4 + i * 0.1}s` }} />
                ))}
              </div>
            ) : (
              <svg className="w-8 h-8 text-cyan-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>
            )}
          </button>
        </div>
        
        <button 
          onMouseEnter={() => playFeedbackSound('hover')}
          onClick={() => { playFeedbackSound('select'); setIsChatOpen(!isChatOpen); }} 
          className="w-16 h-16 bg-[#0a0f1d] border border-white/10 rounded-full flex items-center justify-center text-zinc-400 shadow-xl hover:text-white hover:border-cyan-500/20 transition-all"
        >
          <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/></svg>
        </button>
      </div>

      <CosmicChat avatar={selectedAvatar} isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} onErrorReport={() => {}} walletBalance={fatiBalance} onUserAction={() => playFeedbackSound('hover')} onModelResponse={() => playFeedbackSound('processing')} />
      <AudioPlayer isPlaying={isGlobalMusicPlaying} onToggle={() => { playFeedbackSound('select'); setIsGlobalMusicPlaying(!isGlobalMusicPlaying); }} mode="mantra" onModeChange={() => {}} />
      
      <footer className="h-12 border-t border-white/5 px-10 flex items-center justify-between text-[8px] font-mono text-zinc-800 bg-black/90 z-[100]">
        <div className="tracking-[0.5em] uppercase">PANDAS TECNOVADORES // OCEAN V2 // SINAPSIS RELACIONALES</div>
        <div className="flex gap-10"><span>$FATI: {fatiBalance}</span><span>ESTADO: MAREA_ESTABLE</span></div>
      </footer>
    </div>
  );
};

export default App;
