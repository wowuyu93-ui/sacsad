
import React, { useState, useEffect, useRef } from 'react';
import { AppSettings, Character, AppRoute, HomeConfig, WorldBook, Message } from './types';
import SettingsApp from './components/SettingsApp';
import WeChatApp from './components/wechat/WeChatApp';
import DiaryApp from './components/DiaryApp';
import WorldBookApp from './components/WorldBookApp';
import InteractApp from './components/InteractApp'; 
import { generateChatCompletion, interpolatePrompt } from './services/aiService';

// --- HELPER: Image Compression ---
export const compressImageApp = (file: File, maxWidth = 500, quality = 0.5): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);
                // Return Data URL
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.onerror = (err) => reject(err);
        };
        reader.onerror = (err) => reject(err);
    });
};

const App: React.FC = () => {
  // --- Global State ---
  const [route, setRoute] = useState<AppRoute>(AppRoute.HOME);
  const [currentTime, setCurrentTime] = useState(new Date());

  // --- Persistence ---
  const [settings, setSettings] = useState<AppSettings>(() => {
    // Defines the strict, clean list of models we want to enforce
    const CLEAN_MODEL_LIST = [
        'gemini-3-flash-preview', 
        'gemini-3-pro-preview', 
        'gemini-2.0-flash',
        'gemini-2.0-flash-lite',
        'gemini-2.0-flash-thinking-exp',
        'gemini-1.5-pro',
        'gemini-1.5-flash'
    ];
    const DEFAULT_MODEL = 'gemini-3-flash-preview';

    const saved = localStorage.getItem('small_phone_settings');
    const defaultSettings: AppSettings = {
      apiUrl: 'https://generativelanguage.googleapis.com', 
      apiKey: '',
      model: DEFAULT_MODEL,
      wallpaper: '', // Default empty (uses css default)
      fullScreenMode: false,
      immersiveFontSize: 18,
      widgets: [],
      homeConfig: {
          banner: 'https://picsum.photos/id/16/600/300', 
          albumImages: [
              'https://picsum.photos/id/10/200/200',
              'https://picsum.photos/id/11/200/200',
              'https://picsum.photos/id/12/200/200',
              'https://picsum.photos/id/13/200/200',
              'https://picsum.photos/id/14/200/200'
          ],
          statusText: '100% ✦',
          signature: '@如果天黑前来得及，我要忘了你的眼睛',
          polaroid: {
              image: 'https://picsum.photos/id/30/300/300?grayscale',
              text: 'Memories of Light'
          }
      },
      availableModels: CLEAN_MODEL_LIST,
      globalPersona: {
        name: 'Silent Sanctuary',
        avatar: 'https://ui-avatars.com/api/?name=User&background=333&color=fff',
        description: '一个普通用户',
        diaries: [],
        moments: []
      }
    };
    
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            let currentModel = parsed.model || DEFAULT_MODEL;
            if (!CLEAN_MODEL_LIST.includes(currentModel)) {
                if (currentModel.includes('2.0') && currentModel.includes('flash')) currentModel = 'gemini-2.0-flash';
                else if (currentModel.includes('thinking')) currentModel = 'gemini-2.0-flash-thinking-exp';
                else currentModel = DEFAULT_MODEL;
            }

            return { 
                ...defaultSettings, 
                ...parsed, 
                availableModels: CLEAN_MODEL_LIST,
                model: currentModel,
                homeConfig: { ...defaultSettings.homeConfig, ...(parsed.homeConfig || {}) },
                immersiveFontSize: parsed.immersiveFontSize || 18,
                globalPersona: {
                    ...defaultSettings.globalPersona,
                    ...(parsed.globalPersona || {}),
                    diaries: parsed.globalPersona?.diaries || [],
                    moments: parsed.globalPersona?.moments || []
                },
                interactConfig: {
                    ...(defaultSettings.interactConfig || {}),
                    ...(parsed.interactConfig || {})
                },
                activeGlobalShimejiId: parsed.activeGlobalShimejiId || undefined
            };
        } catch (e) {
            return defaultSettings;
        }
    }
    return defaultSettings;
  });

  const [characters, setCharacters] = useState<Character[]>(() => {
    const saved = localStorage.getItem('small_phone_chars');
    return saved ? JSON.parse(saved) : [];
  });

  const [worldBooks, setWorldBooks] = useState<WorldBook[]>(() => {
      const saved = localStorage.getItem('small_phone_worldbooks');
      return saved ? JSON.parse(saved) : [];
  });

  // --- Edit Modal State ---
  const [editModal, setEditModal] = useState<{
      show: boolean;
      title: string;
      value: string;
      onSave: (val: string) => void;
  }>({ show: false, title: '', value: '', onSave: () => {} });

  // --- Global Shimeji State ---
  const [shimejiBubble, setShimejiBubble] = useState<string | null>(null);
  const [shimejiPos, setShimejiPos] = useState({ x: 20, y: 500 });
  const isDraggingShimeji = useRef(false);
  const shimejiDragStart = useRef({ x: 0, y: 0 });
  const [shimejiIsThinking, setShimejiIsThinking] = useState(false);
  const [shimejiInputVisible, setShimejiInputVisible] = useState(false);
  const [shimejiInputValue, setShimejiInputValue] = useState('');
  const [shimejiMsgQueue, setShimejiMsgQueue] = useState<string[]>([]);

  // --- OS Visual State ---
  const [osPage, setOsPage] = useState(0);
  const [fxMode, setFxMode] = useState<'stars' | 'snow' | 'petals' | 'none'>('stars');
  const [showFxSettings, setShowFxSettings] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // --- Effects ---
  useEffect(() => {
      const CLEAN_MODEL_LIST = ['gemini-3-flash-preview', 'gemini-3-pro-preview', 'gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-2.0-pro-exp', 'gemini-2.0-flash-thinking-exp', 'gemini-1.5-pro', 'gemini-1.5-flash'];
      let needsUpdate = false;
      let newModel = settings.model;
      if (!CLEAN_MODEL_LIST.includes(newModel)) { newModel = 'gemini-3-flash-preview'; needsUpdate = true; }
      if (needsUpdate || settings.availableModels.length !== CLEAN_MODEL_LIST.length) {
          setSettings(prev => ({ ...prev, model: newModel, availableModels: CLEAN_MODEL_LIST }));
      }
  }, []);

  useEffect(() => { localStorage.setItem('small_phone_settings', JSON.stringify(settings)); }, [settings]);
  useEffect(() => { localStorage.setItem('small_phone_chars', JSON.stringify(characters)); }, [characters]);
  useEffect(() => { localStorage.setItem('small_phone_worldbooks', JSON.stringify(worldBooks)); }, [worldBooks]);
  useEffect(() => { const timer = setInterval(() => setCurrentTime(new Date()), 1000); return () => clearInterval(timer); }, []);

  // --- CANVAS FX LOGIC ---
  useEffect(() => {
      if (route !== AppRoute.HOME) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = 375;
      canvas.height = 812;

      let particles: any[] = [];
      let animationFrameId: number;

      class Part {
          x: number; y: number; s: number; vy: number; vx: number; a: number; va: number; o: number;
          constructor() { 
              this.x = Math.random() * 375;
              this.y = -20 - Math.random() * 100;
              this.s = fxMode === 'petals' ? 6+Math.random()*6 : (fxMode === 'snow' ? 2+Math.random()*3 : 1.5);
              this.vy = 1 + Math.random() * 1.2;
              this.vx = (Math.random()-0.5)*1;
              this.a = Math.random()*Math.PI*2;
              this.va = (Math.random()-0.5)*0.03;
              this.o = 0.3 + Math.random()*0.4;
          }
          update() {
              this.y += this.vy;
              this.x += this.vx + Math.sin(this.y/50)*0.5;
              this.a += this.va;
              if(this.y > 812) {
                  this.y = -20;
                  this.x = Math.random() * 375;
              }
          }
          draw(ctx: CanvasRenderingContext2D) {
              ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.a); ctx.globalAlpha = this.o;
              if(fxMode === 'stars') {
                  ctx.shadowBlur = 8; ctx.shadowColor = "rgba(255,255,255,0.8)";
                  ctx.fillStyle = "#FDFBF7"; ctx.font = "14px serif"; ctx.fillText('✦', 0, 0);
              } else if(fxMode === 'petals') {
                  ctx.fillStyle = 'rgba(212, 178, 178, 0.6)'; ctx.beginPath(); ctx.ellipse(0,0,this.s,this.s/2,0,0,Math.PI*2); ctx.fill();
              } else if(fxMode === 'snow') {
                  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0,0,this.s,0,Math.PI*2); ctx.fill();
              }
              ctx.restore();
          }
      }

      const loop = () => {
          ctx.clearRect(0,0,375,812);
          if (fxMode !== 'none') {
              if (particles.length < 35) particles.push(new Part());
              particles.forEach(p => { p.update(); p.draw(ctx); });
          } else {
              particles = [];
          }
          animationFrameId = requestAnimationFrame(loop);
      };
      
      loop();
      return () => cancelAnimationFrame(animationFrameId);
  }, [fxMode, route]);

  // --- Handlers ---
  const updateHomeConfig = (updates: Partial<HomeConfig>) => {
      setSettings(prev => ({ ...prev, homeConfig: { ...(prev.homeConfig || { banner: '', albumImages: [], statusText: '', signature: '', polaroid: { image: '', text: '' } }), ...updates } }));
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { try { const compressed = await compressImageApp(file); updateHomeConfig({ banner: compressed }); } catch(err) { alert("图片处理失败"); } } };
  const handleGlobalAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { try { const compressed = await compressImageApp(file, 200); setSettings(prev => ({ ...prev, globalPersona: { ...prev.globalPersona, avatar: compressed } })); } catch(err) { alert("头像处理失败"); } } };
  const handleCDCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { try { const compressed = await compressImageApp(file, 300); updateHomeConfig({ albumImages: [compressed, ...(settings.homeConfig?.albumImages?.slice(1) || [])] }); } catch (err) { alert("封面上传失败"); } } };
  const handlePolaroidUpload = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { try { const compressed = await compressImageApp(file, 400); updateHomeConfig({ polaroid: { ...(settings.homeConfig?.polaroid || {text:''}), image: compressed } }); } catch (err) { alert("图片上传失败"); } } };

  // --- Global Shimeji Logic ---
  const globalShimejiChar = characters.find(c => c.id === settings.activeGlobalShimejiId);

  useEffect(() => {
      if (!shimejiBubble && shimejiMsgQueue.length > 0) {
          const nextMsg = shimejiMsgQueue[0];
          setShimejiBubble(nextMsg);
          setShimejiMsgQueue(prev => prev.slice(1));
      }
  }, [shimejiBubble, shimejiMsgQueue]);

  const handleGlobalMessageInterceptor = async (message: Message, contextCharId: string) => {
      if (!settings.activeGlobalShimejiId || !globalShimejiChar || !settings.apiKey) return;
      if (contextCharId === settings.activeGlobalShimejiId) return; // Don't react to self-chats
      if (message.isHidden || message.role === 'system') return;

      const targetChar = characters.find(c => c.id === contextCharId);
      const speakerName = message.role === 'user' ? (settings.globalPersona.name || 'User') : (targetChar?.name || 'Unknown');
      const targetName = message.role === 'user' ? (targetChar?.name || 'AI') : (settings.globalPersona.name || 'User');
      
      // 1. Safe Content Snippet (Avoid Base64 spam)
      let contentSnippet = message.content;
      if (message.msgType === 'image') contentSnippet = "[发送了一张图片]";
      else if (message.msgType === 'voice') contentSnippet = "[发送了一条语音]";
      else if (message.msgType === 'transfer') contentSnippet = `[转账: ${message.meta?.amount}]`;
      else if (message.content.length > 100) contentSnippet = message.content.substring(0, 100) + "...";

      // 2. Identity Context (ENHANCED)
      const targetIdentity = targetChar 
          ? `Name: ${targetChar.name}, Nickname: ${targetChar.remark}, Persona Snippet: ${targetChar.personality.slice(0, 60)}...` 
          : "Unknown Person";

      const observationContext = `[Shimeji 视觉记忆] 你在桌面模式看到了: ${speakerName} 对 ${targetName} 说: "${contentSnippet}"`;
      
      const observationMsg: Message = {
          id: Date.now().toString() + "_obs",
          role: 'system',
          content: observationContext,
          timestamp: Date.now(),
          isHidden: true
      };

      // Random chance to react (40% chance)
      if (Math.random() > 0.4) {
          setCharacters(prev => prev.map(c => c.id === globalShimejiChar.id ? { ...c, messages: [...c.messages, observationMsg] } : c));
          return;
      }

      setShimejiIsThinking(true);
      try {
          // 3. Anti-Repetition History (ENHANCED)
          // Get last 8 messages to ensure variety
          const recentHistory = globalShimejiChar.messages
              .filter(m => m.role === 'model' && !m.isHidden)
              .slice(-8) 
              .map(m => m.content.replace(/\[.*?\]/g, '').trim()) // Clean tags
              .join(" | ");

          const prompt = `
[SYSTEM: Desktop Pet / Shimeji Observer]
Role: You are "${globalShimejiChar.name}" residing on the user's screen.
Personality: ${globalShimejiChar.personality}

[CURRENT SITUATION]
The user is chatting with another person.
Target Identity: ${targetIdentity}

[EVENT]
${speakerName} said to ${targetName}: "${contentSnippet}"

[INSTRUCTION]
React to this conversation snippet as a desktop pet.
1. Be jealous, sarcastic, helpful, curious, or indifferent based on your specific personality.
2. Since you know who the user is talking to (Target Identity), you can mention them or comment on their relationship.
3. Keep it SHORT (under 20 words).
4. Pure text only.
5. **CRITICAL**: Do NOT repeat these recent remarks you made: [${recentHistory}]
6. Output something fresh and context-aware.
`;
          const reply = await generateChatCompletion([{ role: 'user', content: prompt }], settings);
          if (reply) {
              const replies = reply.split('|||').filter(r => r.trim());
              const finalReply = replies[0].trim();
              
              const formattedReply = `（${finalReply}）`;
              setShimejiMsgQueue(prev => [...prev, formattedReply]);
              
              const reactionMsg: Message = {
                  id: Date.now().toString() + "_react",
                  role: 'model',
                  content: `[桌面气泡吐槽] ${finalReply}`,
                  timestamp: Date.now() + 1
              };
              setCharacters(prev => prev.map(c => c.id === globalShimejiChar.id ? { ...c, messages: [...c.messages, observationMsg, reactionMsg] } : c));
          } else {
             setCharacters(prev => prev.map(c => c.id === globalShimejiChar.id ? { ...c, messages: [...c.messages, observationMsg] } : c));
          }
      } catch (e) { 
          // fail silently
      }
      setShimejiIsThinking(false);
  };

  const handleShimejiDragStart = (e: React.PointerEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'BUTTON') return;
      isDraggingShimeji.current = true;
      shimejiDragStart.current = { x: e.clientX - shimejiPos.x, y: e.clientY - shimejiPos.y };
      e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handleShimejiDragMove = (e: React.PointerEvent) => {
      if (!isDraggingShimeji.current) return;
      setShimejiPos({ x: e.clientX - shimejiDragStart.current.x, y: e.clientY - shimejiDragStart.current.y });
  };
  const handleShimejiDragEnd = (e: React.PointerEvent) => {
      isDraggingShimeji.current = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const handleShimejiBubbleClick = () => {
      if (shimejiMsgQueue.length > 0) {
          const next = shimejiMsgQueue[0];
          setShimejiBubble(next);
          setShimejiMsgQueue(prev => prev.slice(1));
      } else {
          setShimejiInputVisible(true);
      }
  };

  const handleShimejiReply = async () => {
      if (!shimejiInputValue.trim() || !globalShimejiChar) return;
      const userText = shimejiInputValue.trim();
      setShimejiInputValue('');
      setShimejiInputVisible(false);
      setShimejiIsThinking(true);

      const userMsg: Message = {
          id: Date.now().toString(),
          role: 'user',
          content: `[桌面回复] ${userText}`,
          timestamp: Date.now()
      };
      
      const updatedCharWithUser = { ...globalShimejiChar, messages: [...globalShimejiChar.messages, userMsg] };
      
      try {
          const recentMsgs = updatedCharWithUser.messages.slice(-10).map(m => `${m.role === 'user' ? 'User' : 'You'}: ${m.content}`).join('\n');
          const prompt = `
[SYSTEM: Desktop Pet Mode]
You are "${globalShimejiChar.name}".
Conversation History:
${recentMsgs}

User just said via Desktop Bubble: "${userText}"
Reply shortly (under 20 words).
`;
          const reply = await generateChatCompletion([{ role: 'user', content: prompt }], settings);
          
          if (reply) {
              const cleanReply = reply.replace(/\[桌面回复\]/g, '').trim();
              setShimejiBubble(`（${cleanReply}）`);
              setShimejiMsgQueue([]); 
              const aiMsg: Message = {
                  id: (Date.now() + 1).toString(),
                  role: 'model',
                  content: `[桌面回复] ${cleanReply}`, 
                  timestamp: Date.now() + 1
              };
              setCharacters(prev => prev.map(c => c.id === globalShimejiChar.id ? { ...c, messages: [...c.messages, userMsg, aiMsg] } : c));
          }
      } catch (e) {
          console.error(e);
      }
      setShimejiIsThinking(false);
  };

  // --- RENDER AESTHETIC HOME ---
  const renderAestheticHome = () => {
      // CSS Injection for new OS style
      const osStyles = `
        .phone-shell {
            background: ${settings.wallpaper && settings.wallpaper.startsWith('#') ? settings.wallpaper : (settings.wallpaper ? `url(${settings.wallpaper}) center/cover no-repeat` : '#f7f7f7')};
            transition: background 0.5s ease;
        }
        /* New PREMIUM ICON Style: "Soft Porcelain" */
        .app-icon {
            position: relative;
            background: linear-gradient(145deg, rgba(255, 255, 255, 0.7) 0%, rgba(255, 255, 255, 0.4) 100%);
            backdrop-filter: blur(24px);
            -webkit-backdrop-filter: blur(24px);
            border: 1px solid rgba(255, 255, 255, 0.6);
            /* Richer shadows for depth and volume */
            box-shadow: 
                0 8px 16px -4px rgba(0, 0, 0, 0.05), 
                inset 0 1px 0 rgba(255, 255, 255, 0.8), 
                inset 0 -1px 0 rgba(255, 255, 255, 0.1);
            border-radius: 24px;
            transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
            color: #1a1a1a;
        }
        .app-icon:active {
            transform: scale(0.92);
            background: linear-gradient(145deg, rgba(255, 255, 255, 0.8) 0%, rgba(255, 255, 255, 0.5) 100%);
        }

        /* Glass Widget: Matching "Soft Porcelain" aesthetic */
        .glass-widget {
            background: linear-gradient(180deg, rgba(255, 255, 255, 0.6) 0%, rgba(255, 255, 255, 0.4) 100%);
            backdrop-filter: blur(30px);
            -webkit-backdrop-filter: blur(30px);
            border: 1px solid rgba(255, 255, 255, 0.5);
            box-shadow: 
                0 15px 35px -5px rgba(0, 0, 0, 0.05),
                inset 0 1px 0 rgba(255, 255, 255, 0.6);
            border-radius: 28px;
            cursor: pointer;
            transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
            overflow: hidden;
        }
        .glass-widget:active { transform: scale(0.98); background: rgba(255, 255, 255, 0.6); }
        
        /* Beautiful Moon - Enhanced Glow */
        .moon-orb {
            width: 100px; height: 100px; 
            border-radius: 50%;
            position: relative; 
            margin: 0 auto 16px;
            background: radial-gradient(circle at 30% 30%, #ffffff, #e2e8f0);
            box-shadow: 0 0 40px rgba(255, 255, 255, 0.6), inset -10px -10px 20px rgba(71, 85, 105, 0.1);
        }
        .moon-craters {
            position: absolute; top: 0; left: 0; right: 0; bottom: 0;
            border-radius: 50%;
            background-image: url('https://www.transparenttextures.com/patterns/stardust.png');
            opacity: 0.3;
            mix-blend-mode: multiply;
        }
        .moon-phase-mask {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            border-radius: 50%;
            background: #0f172a;
            transform: translateX(35%); 
            mix-blend-mode: multiply; 
            opacity: 0.85;
            filter: blur(4px);
        }
        
        .cd-disk {
            animation: rotate 10s linear infinite;
            box-shadow: 0 0 20px rgba(0,0,0,0.3);
            border: 1px solid rgba(255,255,255,0.1);
        }
        @keyframes rotate { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `;

      return (
          <div className="h-full w-full relative font-['os-main'] text-[#1a1a1a]">
              <style>{osStyles}</style>
              <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-0" />

              {/* Status Bar */}
              <div className="absolute top-3 w-full px-8 flex justify-between text-[10px] opacity-60 font-['os-label'] tracking-widest z-50 pointer-events-none mix-blend-overlay">
                  <div>{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                  <div>✦ 100%</div>
              </div>

              {/* Settings Button */}
              <button 
                onClick={() => setRoute(AppRoute.SETTINGS)}
                className="absolute top-12 right-7 z-50 w-9 h-9 rounded-full bg-white/40 backdrop-blur-md border border-white/40 flex items-center justify-center opacity-90 hover:opacity-100 hover:bg-white/60 transition active:scale-90 shadow-sm"
              >
                  <i className="fas fa-cog text-xs text-stone-700"></i>
              </button>

              {/* Fx Toggle Button (Left) */}
              <button 
                onClick={() => setShowFxSettings(!showFxSettings)}
                className="absolute top-12 left-7 z-50 w-9 h-9 rounded-full bg-white/40 backdrop-blur-md border border-white/40 flex items-center justify-center opacity-90 hover:opacity-100 hover:bg-white/60 transition active:scale-90 shadow-sm"
              >
                  <i className="fas fa-magic text-xs text-stone-700"></i>
              </button>

              {/* Page Slider */}
              <div 
                className="flex w-[200%] h-full transition-transform duration-700 ease-[cubic-bezier(0.2,1,0.2,1)] z-10"
                style={{ transform: `translateX(-${osPage * 50}%)` }}
              >
                  {/* PAGE 1 */}
                  <div className="w-1/2 h-full p-6 pt-12 flex flex-col box-border">
                      <div className="mt-8 mb-6 px-2">
                          <div className="font-['os-title'] text-5xl tracking-tighter text-[#1a1a1a] drop-shadow-sm">
                              {currentTime.getHours().toString().padStart(2, '0')}:{currentTime.getMinutes().toString().padStart(2, '0')}
                          </div>
                          <div className="font-['os-script'] text-2xl opacity-50 -mt-1 ml-1">{settings.homeConfig?.statusText || 'Celestial Morning'}</div>
                      </div>

                      {/* Profile Card - Enhanced for better contrast */}
                      <div className="glass-widget mb-6 shadow-[0_15px_40px_rgba(0,0,0,0.03)] relative overflow-hidden group">
                          <div className="h-24 bg-[#f9f9f9]/30 relative">
                              {settings.homeConfig?.banner && <img src={settings.homeConfig.banner} className="w-full h-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-105" />}
                              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 text-[8px] tracking-widest bg-white/30 backdrop-blur-[4px] transition text-stone-800 font-bold">CHANGE BANNER</div>
                              <input type="file" accept="image/*" onChange={handleBannerUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                          </div>
                          <div className="px-5 pb-5 flex items-end gap-4 -mt-10 relative z-10">
                              <div className="w-18 h-18 bg-white/60 backdrop-blur-xl rounded-2xl p-1 shadow-lg relative group overflow-hidden border border-white/60">
                                  <img src={settings.globalPersona.avatar} className="w-16 h-16 rounded-xl object-cover shadow-sm" />
                                  <input type="file" accept="image/*" onChange={handleGlobalAvatarUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                              </div>
                              <div className="flex-1 pb-1">
                                  <div onClick={() => setEditModal({show: true, title: "修改名字", value: settings.globalPersona.name, onSave: (val) => setSettings(prev => ({ ...prev, globalPersona: { ...prev.globalPersona, name: val } }))})} className="text-lg font-bold truncate cursor-pointer hover:opacity-70 text-stone-900 tracking-tight drop-shadow-sm">{settings.globalPersona.name}</div>
                                  <div onClick={() => setEditModal({show: true, title: "修改签名", value: settings.homeConfig?.signature || '', onSave: (val) => updateHomeConfig({ signature: val })})} className="text-[10px] opacity-60 italic mt-0.5 truncate cursor-pointer hover:opacity-100 max-w-[180px] font-medium text-stone-600">{settings.homeConfig?.signature || 'Silence...'}</div>
                              </div>
                          </div>
                      </div>

                      {/* Split Section 1 - App Icons */}
                      <div className="flex gap-4 mb-4 h-36">
                          <div className="flex-1 grid grid-cols-2 gap-3">
                              <div onClick={() => setRoute(AppRoute.WECHAT)} className="app-icon flex flex-col items-center justify-center gap-1 cursor-pointer group hover:-translate-y-1 hover:shadow-lg transition-transform duration-300">
                                  <div className="text-2xl group-hover:scale-110 transition duration-300 drop-shadow-sm">🕊️</div>
                                  <div className="text-[9px] font-['os-label'] opacity-70 uppercase tracking-widest font-bold mt-1">Social</div>
                              </div>
                              <div onClick={() => setRoute(AppRoute.DIARY)} className="app-icon flex flex-col items-center justify-center gap-1 cursor-pointer group hover:-translate-y-1 hover:shadow-lg transition-transform duration-300">
                                  <div className="text-2xl group-hover:scale-110 transition duration-300 drop-shadow-sm">🪐</div>
                                  <div className="text-[9px] font-['os-label'] opacity-70 uppercase tracking-widest font-bold mt-1">Mood</div>
                              </div>
                              <div onClick={() => setRoute(AppRoute.INTERACT)} className="app-icon flex flex-col items-center justify-center gap-1 cursor-pointer group hover:-translate-y-1 hover:shadow-lg transition-transform duration-300">
                                  <div className="text-2xl group-hover:scale-110 transition duration-300 drop-shadow-sm">📷</div>
                                  <div className="text-[9px] font-['os-label'] opacity-70 uppercase tracking-widest font-bold mt-1">Snap</div>
                              </div>
                              <div onClick={() => setRoute(AppRoute.WORLDBOOK)} className="app-icon flex flex-col items-center justify-center gap-1 cursor-pointer group hover:-translate-y-1 hover:shadow-lg transition-transform duration-300">
                                  <div className="text-2xl group-hover:scale-110 transition duration-300 drop-shadow-sm">🕯️</div>
                                  <div className="text-[9px] font-['os-label'] opacity-70 uppercase tracking-widest font-bold mt-1">Log</div>
                              </div>
                          </div>
                          <div className="w-32 glass-widget flex flex-col items-center justify-center p-2 relative group hover:shadow-lg transition duration-500" onClick={() => document.getElementById('cd-upload')?.click()}>
                              <div className="w-20 h-20 rounded-full bg-[#1a1a1a] shadow-2xl flex items-center justify-center cd-disk relative border border-white/10 group-hover:scale-105 transition duration-500">
                                  <div className="w-8 h-8 bg-gray-800 rounded-full overflow-hidden border border-white/20">
                                      {settings.homeConfig?.albumImages?.[0] && <img src={settings.homeConfig.albumImages[0]} className="w-full h-full object-cover opacity-80" />}
                                  </div>
                                  <div className="absolute w-2 h-2 bg-[#f7f7f7] rounded-full border border-black z-10"></div>
                              </div>
                              <div className="mt-3 text-[8px] font-['os-title'] tracking-[3px] opacity-60 font-bold text-stone-600">PLAYING</div>
                              <input id="cd-upload" type="file" accept="image/*" onChange={handleCDCoverUpload} className="hidden" />
                          </div>
                      </div>

                      {/* Split Section 2 - Daily Mood */}
                      <div className="flex gap-4 flex-1 max-h-32">
                          <div className="flex-[1.2] glass-widget p-5 flex flex-col justify-center relative overflow-hidden group hover:shadow-lg transition duration-500">
                              <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                              <div className="font-['os-script'] text-2xl opacity-90 text-stone-800 drop-shadow-sm">Daily Mood</div>
                              <div className="text-[10px] leading-relaxed opacity-60 italic mt-1 font-serif text-stone-600">"Softness is a quiet strength."</div>
                          </div>
                          <div className="flex-1 grid grid-cols-2 gap-3">
                              {/* Placeholders / Extras - Glass Style */}
                              <div className="app-icon flex items-center justify-center text-lg opacity-50 hover:opacity-100 transition hover:-translate-y-1">🎞️</div>
                              <div className="app-icon flex items-center justify-center text-lg opacity-50 hover:opacity-100 transition hover:-translate-y-1">🕰️</div>
                              <div className="app-icon flex items-center justify-center text-lg opacity-50 hover:opacity-100 transition hover:-translate-y-1">✦</div>
                              <div className="app-icon flex items-center justify-center text-lg opacity-50 hover:opacity-100 transition hover:-translate-y-1">❄️</div>
                          </div>
                      </div>
                  </div>

                  {/* PAGE 2 */}
                  <div className="w-1/2 h-full p-6 pt-16 flex flex-col box-border">
                      <div className="glass-widget p-8 flex flex-col items-center justify-center mb-4 min-h-[220px] relative overflow-hidden hover:shadow-xl transition duration-500">
                          {/* Subtle Stars Background in Moon Widget */}
                          <div className="absolute inset-0 opacity-20 pointer-events-none" style={{backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '20px 20px'}}></div>
                          
                          <div className="moon-orb mb-6">
                              <div className="moon-craters"></div>
                              <div className="moon-phase-mask"></div>
                          </div>
                          <div className="font-['os-title'] text-xs tracking-[4px] opacity-80 font-bold text-stone-800">WAXING CRESCENT</div>
                          <div className="text-[9px] opacity-50 tracking-widest mt-1 font-mono text-stone-500">ILLUMINATION 24%</div>
                      </div>

                      <div className="glass-widget p-6 text-center mb-auto hover:shadow-lg transition duration-500">
                          <div className="text-[9px] italic opacity-50 mb-4 tracking-[3px] font-bold text-stone-600">CALENDAR</div>
                          <div className="grid grid-cols-7 gap-4 text-[10px] font-light opacity-80 font-sans text-stone-800">
                              <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
                              <span className="opacity-30">29</span><span className="opacity-30">30</span><span className="opacity-30">31</span><span>1</span><span>2</span><span>3</span><span>4</span>
                              <span>5</span><span>6</span><span>7</span><span className="font-bold border-b border-stone-800 pb-0.5">8</span><span>9</span><span>10</span><span>11</span>
                          </div>
                      </div>

                      <div className="bg-white/80 backdrop-blur-xl p-3 pb-8 rounded-lg shadow-[0_10px_40px_rgba(0,0,0,0.08)] rotate-1 hover:rotate-0 transition duration-500 mb-20 relative group border border-white/60">
                          <div className="aspect-square bg-stone-100 overflow-hidden rounded-sm relative shadow-inner">
                              {settings.homeConfig?.polaroid?.image && <img src={settings.homeConfig.polaroid.image} className="w-full h-full object-cover" />}
                              <input type="file" accept="image/*" onChange={handlePolaroidUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                          </div>
                          <div onClick={() => setEditModal({show: true, title: "修改拍立得文字", value: settings.homeConfig?.polaroid?.text || '', onSave: (val) => updateHomeConfig({ polaroid: { ...(settings.homeConfig?.polaroid || {image:''}), text: val } })})} className="mt-4 text-center font-['os-script'] text-xl opacity-60 cursor-pointer hover:opacity-100 text-stone-800">{settings.homeConfig?.polaroid?.text || 'Memories'}</div>
                      </div>
                  </div>
              </div>

              {/* Dots */}
              <div className="absolute bottom-32 w-full flex justify-center gap-2 z-50">
                  <div onClick={() => setOsPage(0)} className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer shadow-sm ${osPage === 0 ? 'w-5 bg-white/90' : 'w-1.5 bg-white/30'}`}></div>
                  <div onClick={() => setOsPage(1)} className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer shadow-sm ${osPage === 1 ? 'w-5 bg-white/90' : 'w-1.5 bg-white/30'}`}></div>
              </div>

              {/* Dock - Updated to be more premium */}
              <div className="absolute bottom-6 left-6 right-6 h-22 bg-white/20 backdrop-blur-2xl border border-white/30 rounded-[40px] flex justify-around items-center z-[60] shadow-[0_15px_40px_rgba(0,0,0,0.08)] px-4 py-3">
                  <div onClick={() => setRoute(AppRoute.WECHAT)} className="w-14 h-14 bg-white/40 rounded-[22px] flex items-center justify-center text-2xl shadow-sm cursor-pointer hover:scale-110 transition active:scale-95 border border-white/40 hover:bg-white/60">💬</div>
                  <div onClick={() => setRoute(AppRoute.DIARY)} className="w-14 h-14 bg-white/40 rounded-[22px] flex items-center justify-center text-2xl shadow-sm cursor-pointer hover:scale-110 transition active:scale-95 border border-white/40 hover:bg-white/60">📔</div>
                  <div onClick={() => setRoute(AppRoute.INTERACT)} className="w-14 h-14 bg-white/40 rounded-[22px] flex items-center justify-center text-2xl shadow-sm cursor-pointer hover:scale-110 transition active:scale-95 border border-white/40 hover:bg-white/60">🎮</div>
                  <div onClick={() => setRoute(AppRoute.SETTINGS)} className="w-14 h-14 bg-white/40 rounded-[22px] flex items-center justify-center text-2xl shadow-sm cursor-pointer hover:scale-110 transition active:scale-95 border border-white/40 hover:bg-white/60">⚙️</div>
              </div>

              {/* FX Settings Tray */}
              <div className={`absolute bottom-0 left-0 w-full bg-white rounded-t-[40px] p-8 z-[100] transition-transform duration-500 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] ${showFxSettings ? 'translate-y-0' : 'translate-y-full'}`}>
                  <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-6"></div>
                  <div className="space-y-2">
                      <button onClick={() => setFxMode('none')} className={`w-full p-3 rounded-xl text-[10px] tracking-[2px] uppercase font-bold flex justify-between ${fxMode === 'none' ? 'bg-[#1a1a1a] text-white' : 'bg-gray-50 text-gray-500'}`}><span>Pure Clean</span>{fxMode==='none' && '●'}</button>
                      <button onClick={() => setFxMode('petals')} className={`w-full p-3 rounded-xl text-[10px] tracking-[2px] uppercase font-bold flex justify-between ${fxMode === 'petals' ? 'bg-[#1a1a1a] text-white' : 'bg-gray-50 text-gray-500'}`}><span>Sakura Petals</span>{fxMode==='petals' && '●'}</button>
                      <button onClick={() => setFxMode('snow')} className={`w-full p-3 rounded-xl text-[10px] tracking-[2px] uppercase font-bold flex justify-between ${fxMode === 'snow' ? 'bg-[#1a1a1a] text-white' : 'bg-gray-50 text-gray-500'}`}><span>Winter Frost</span>{fxMode==='snow' && '●'}</button>
                      <button onClick={() => setFxMode('stars')} className={`w-full p-3 rounded-xl text-[10px] tracking-[2px] uppercase font-bold flex justify-between ${fxMode === 'stars' ? 'bg-[#1a1a1a] text-white' : 'bg-gray-50 text-gray-500'}`}><span>Glowing Stars</span>{fxMode==='stars' && '●'}</button>
                  </div>
                  <button onClick={() => setShowFxSettings(false)} className="w-full py-4 mt-6 bg-black text-white rounded-2xl font-bold text-[10px] tracking-[4px]">CONFIRM</button>
              </div>
          </div>
      );
  };

  const renderPlaceholderApp = (title: string, icon: string, color: string) => (
      <div className="h-full bg-white flex flex-col">
          <div className="p-4 border-b border-gray-100 flex items-center gap-4"><button onClick={() => setRoute(AppRoute.HOME)} className="text-gray-500 hover:bg-gray-100 p-2 rounded-full"><i className="fas fa-arrow-left"></i></button><h1 className={`text-xl font-bold ${color} flex items-center gap-2`}><i className={`fas ${icon}`}></i> {title}</h1></div>
          <div className="flex-1 flex flex-col items-center justify-center text-gray-300 gap-4"><i className={`fas ${icon} text-6xl opacity-20`}></i><span className="text-sm font-bold opacity-50">功能开发中...</span></div>
      </div>
  );

  return (
    // Update Phone Shell style to match the new aesthetic (thicker white border, rounded)
    <div className={`relative overflow-hidden font-sans flex flex-col bg-[#f7f7f7] text-[#1a1a1a] shadow-[0_30px_80px_rgba(0,0,0,0.15)] transition-all duration-300 ${settings.fullScreenMode ? 'w-full h-full rounded-none border-0' : 'w-[375px] h-[812px] rounded-[60px] border-[12px] border-white'} phone-shell`}>
       
       <div className="flex-1 overflow-hidden relative rounded-[48px]">
          {route === AppRoute.HOME && renderAestheticHome()}
          {/* PASSING handleGlobalMessageInterceptor DOWN TO WECHAT APP */}
          {route === AppRoute.WECHAT && <WeChatApp settings={settings} onUpdateSettings={setSettings} characters={characters} onUpdateCharacters={setCharacters} worldBooks={worldBooks} onClose={() => setRoute(AppRoute.HOME)} onMessageSent={handleGlobalMessageInterceptor} />}
          {route === AppRoute.DIARY && <DiaryApp settings={settings} onUpdateSettings={setSettings} characters={characters} onUpdateCharacters={setCharacters} onClose={() => setRoute(AppRoute.HOME)} />}
          {route === AppRoute.SETTINGS && <SettingsApp settings={settings} updateSettings={setSettings} characters={characters} onUpdateCharacters={setCharacters} worldBooks={worldBooks} onUpdateWorldBooks={setWorldBooks} onClose={() => setRoute(AppRoute.HOME)} />}
          {route === AppRoute.WORLDBOOK && <WorldBookApp worldBooks={worldBooks} onUpdateWorldBooks={setWorldBooks} onClose={() => setRoute(AppRoute.HOME)} />}
          {route === AppRoute.INTERACT && <InteractApp settings={settings} onUpdateSettings={setSettings} characters={characters} onUpdateCharacters={setCharacters} onClose={() => setRoute(AppRoute.HOME)} />}
          {route === AppRoute.READING && renderPlaceholderApp('绿茶小说', 'fa-leaf', 'text-emerald-600')}
       </div>

       {/* --- GLOBAL SHIMEJI LAYER (Keep functioning) --- */}
       {globalShimejiChar && (
           <div 
               onPointerDown={handleShimejiDragStart}
               onPointerMove={handleShimejiDragMove}
               onPointerUp={handleShimejiDragEnd}
               onPointerCancel={handleShimejiDragEnd}
               className="absolute z-[200] touch-none"
               style={{ 
                   left: shimejiPos.x, 
                   top: shimejiPos.y,
                   cursor: isDraggingShimeji.current ? 'grabbing' : 'grab'
               }}
           >
               <div className="relative group">
                   {/* Avatar */}
                   <div onClick={() => setShimejiInputVisible(!shimejiInputVisible)} className="relative cursor-pointer transition-transform active:scale-95">
                       <img src={globalShimejiChar.avatar} className="w-16 h-16 rounded-full border-4 border-white shadow-xl object-cover pointer-events-none" />
                       {shimejiIsThinking && (
                           <div className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 rounded-full animate-bounce border-2 border-white"></div>
                       )}
                   </div>

                   {/* Bubble */}
                   {shimejiBubble && (
                       <div 
                         onClick={handleShimejiBubbleClick}
                         className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-white/90 backdrop-blur p-3 rounded-2xl shadow-xl text-xs font-bold text-stone-800 animate-fade-in border border-stone-200 text-center cursor-pointer hover:bg-white transition z-10"
                       >
                           {/* CLOSE BUTTON */}
                           <button 
                               onClick={(e) => { e.stopPropagation(); setShimejiBubble(null); }}
                               className="absolute -top-2 -right-2 w-5 h-5 bg-stone-200 text-stone-500 rounded-full flex items-center justify-center text-[10px] hover:bg-stone-300 z-20 shadow-sm border border-white"
                           >
                               <i className="fas fa-times"></i>
                           </button>

                           {shimejiBubble}
                           {/* Counter Badge for Queue */}
                           {shimejiMsgQueue.length > 0 && (
                               <div className="absolute -bottom-2 -right-2 bg-red-500 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold border-2 border-white shadow-sm animate-bounce">
                                   {shimejiMsgQueue.length + 1}
                               </div>
                           )}
                           <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-white"></div>
                       </div>
                   )}

                   {/* Reply Input */}
                   {shimejiInputVisible && (
                       <div 
                         className="absolute top-full left-1/2 -translate-x-1/2 mt-2 bg-white rounded-xl shadow-xl border border-stone-200 p-2 flex gap-2 w-56 animate-fade-in"
                         onPointerDown={e => e.stopPropagation()} // Stop drag when interacting with input
                       >
                           <input 
                                autoFocus
                                value={shimejiInputValue}
                                onChange={e => setShimejiInputValue(e.target.value)}
                                onKeyDown={e => { if(e.key === 'Enter') handleShimejiReply(); }}
                                className="flex-1 bg-stone-50 border border-stone-200 rounded px-2 py-1 text-xs outline-none focus:border-stone-400"
                                placeholder={`回复 ${globalShimejiChar.name}...`}
                           />
                           <button onClick={handleShimejiReply} className="w-6 h-6 bg-stone-800 text-white rounded-full flex items-center justify-center text-[10px] hover:bg-black transition"><i className="fas fa-paper-plane"></i></button>
                       </div>
                   )}
               </div>
           </div>
       )}

       {editModal.show && (
           <div className="absolute inset-0 z-[100] bg-black/30 backdrop-blur-sm flex flex-col justify-end" onClick={() => setEditModal({...editModal, show: false})}>
               <div className="bg-white rounded-t-3xl p-6 animate-slide-up shadow-2xl" onClick={e => e.stopPropagation()}>
                   <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto mb-6"></div>
                   <h3 className="font-bold text-lg mb-4 text-stone-800">{editModal.title}</h3>
                   <input autoFocus value={editModal.value} onChange={(e) => setEditModal({ ...editModal, value: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { editModal.onSave(editModal.value); setEditModal({ ...editModal, show: false }); } }} className="w-full bg-stone-100 p-4 rounded-xl text-lg mb-6 focus:outline-none focus:ring-2 focus:ring-stone-800 text-stone-800" />
                   <div className="flex gap-3"><button onClick={() => setEditModal({...editModal, show: false})} className="flex-1 py-3 bg-stone-100 font-bold text-stone-500 rounded-xl hover:bg-stone-200 transition">取消</button><button onClick={() => { editModal.onSave(editModal.value); setEditModal({ ...editModal, show: false }); }} className="flex-1 py-3 bg-stone-900 font-bold text-white rounded-xl hover:bg-stone-800 transition shadow-lg">保存</button></div>
                   <div className="h-4"></div>
               </div>
           </div>
       )}
    </div>
  );
};

export default App;
