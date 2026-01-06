
import React, { useState, useEffect, useRef } from 'react';
import { AppSettings, Character, AppRoute, HomeConfig, WorldBook, Message } from './types';
import SettingsApp from './components/SettingsApp';
import WeChatApp from './components/wechat/WeChatApp';
import DiaryApp from './components/DiaryApp';
import WorldBookApp from './components/WorldBookApp';
import InteractApp from './components/InteractApp'; // Import new app
import { generateChatCompletion, interpolatePrompt } from './services/aiService';

// --- HELPER: Image Compression ---
// This fixes the issue where images are too large for localStorage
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
          statusText: '我不會再讓你一個人了',
          signature: '@如果天黑前来得及，我要忘了你的眼睛',
          polaroid: {
              image: 'https://picsum.photos/id/30/300/300?grayscale',
              text: 'First Choice'
          }
      },
      availableModels: CLEAN_MODEL_LIST,
      globalPersona: {
        name: '夜.',
        avatar: 'https://ui-avatars.com/api/?name=Night&background=333&color=fff',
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
  
  // New: Message Queue for Shimeji
  const [shimejiMsgQueue, setShimejiMsgQueue] = useState<string[]>([]);

  // --- Effects ---
  
  useEffect(() => {
      // Clean model logic on mount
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

  // --- Handlers ---
  const updateHomeConfig = (updates: Partial<HomeConfig>) => {
      setSettings(prev => ({ ...prev, homeConfig: { ...(prev.homeConfig || { banner: '', albumImages: [], statusText: '', signature: '', polaroid: { image: '', text: '' } }), ...updates } }));
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { try { const compressed = await compressImageApp(file); updateHomeConfig({ banner: compressed }); } catch(err) { alert("图片处理失败"); } } };
  const handleGlobalAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { try { const compressed = await compressImageApp(file, 200); setSettings(prev => ({ ...prev, globalPersona: { ...prev.globalPersona, avatar: compressed } })); } catch(err) { alert("头像处理失败"); } } };
  const handleAlbumUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { try { const compressed = await compressImageApp(file, 300); const newImages = [...(settings.homeConfig?.albumImages || [])]; newImages[index] = compressed; updateHomeConfig({ albumImages: newImages }); } catch(err) { alert("图片上传失败"); } } };
  const handlePolaroidUpload = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { try { const compressed = await compressImageApp(file, 400); updateHomeConfig({ polaroid: { ...(settings.homeConfig?.polaroid || {text:''}), image: compressed } }); } catch (err) { alert("图片上传失败"); } } };

  // --- Global Shimeji Logic ---
  const globalShimejiChar = characters.find(c => c.id === settings.activeGlobalShimejiId);

  // Effect to auto-play first message if queue has items and no bubble is shown
  useEffect(() => {
      if (!shimejiBubble && shimejiMsgQueue.length > 0) {
          const nextMsg = shimejiMsgQueue[0];
          setShimejiBubble(nextMsg);
          setShimejiMsgQueue(prev => prev.slice(1));
      }
  }, [shimejiBubble, shimejiMsgQueue]);

  const handleGlobalMessageInterceptor = async (message: Message, contextCharId: string) => {
      // 1. Check if Shimeji is active
      if (!settings.activeGlobalShimejiId || !globalShimejiChar || !settings.apiKey) return;
      // 2. Don't react to self (if chatting with the Shimeji char directly)
      if (contextCharId === settings.activeGlobalShimejiId) return;
      // 3. Don't react if message is hidden/system (unless we want to track system events, but usually no)
      if (message.isHidden || message.role === 'system') return;

      const targetChar = characters.find(c => c.id === contextCharId);
      const speakerName = message.role === 'user' ? (settings.globalPersona.name || 'User') : (targetChar?.name || 'Unknown');
      const targetName = message.role === 'user' ? (targetChar?.name || 'AI') : (settings.globalPersona.name || 'User');

      // --- MEMORY SYNC: Inject Observation into Shimeji's History ---
      // This allows the Shimeji to "Remember" what it saw later in the chat
      const observationContext = `[Shimeji 视觉记忆] 你在桌面模式看到了: ${speakerName} 对 ${targetName} 说: "${message.content}"`;
      
      const observationMsg: Message = {
          id: Date.now().toString() + "_obs",
          role: 'system', // System role so it acts as internal memory/log
          content: observationContext,
          timestamp: Date.now(),
          isHidden: true // Hide from chat view, but AI sees it in history
      };

      // 4. Probability Check (30% chance to react)
      if (Math.random() > 0.3) {
          // Even if not reacting, we silently save the observation so logic in #3 (Memory) works?
          // Let's save it regardless so it remembers everything.
          setCharacters(prev => prev.map(c => c.id === globalShimejiChar.id ? { ...c, messages: [...c.messages, observationMsg] } : c));
          return;
      }

      // 5. Generate Reaction
      setShimejiIsThinking(true);
      try {
          const prompt = `
[SYSTEM: Desktop Pet / Shimeji Observer]
You are "${globalShimejiChar.name}" (Personality: ${globalShimejiChar.personality}).
You are watching the user chat with "${targetChar?.name}".

Observation: ${speakerName} said: "${message.content}"

[INSTRUCTION]
React to this. Be jealous, sarcastic, or helpful.
Short (under 20 words).
Pure text.
`;
          const reply = await generateChatCompletion([{ role: 'user', content: prompt }], settings);
          if (reply) {
              const replies = reply.split('|||').filter(r => r.trim());
              const formattedReplies = replies.map(r => `（${r.trim()}）`);
              
              // Add ALL formatted replies to queue immediately
              setShimejiMsgQueue(prev => [...prev, ...formattedReplies]);
              
              // --- SAVE INTERACTION TO MEMORY ---
              // FIX: Ensure no double tags if AI hallucinations happen
              const cleanReply = reply.replace(/\[桌面气泡吐槽\]/g, '').trim();
              
              const reactionMsg: Message = {
                  id: Date.now().toString() + "_react",
                  role: 'model',
                  content: `[桌面气泡吐槽] ${cleanReply}`, // Tag it so AI knows it was a bubble
                  timestamp: Date.now() + 1
              };

              // Update State with BOTH observation and reaction
              setCharacters(prev => prev.map(c => c.id === globalShimejiChar.id ? { ...c, messages: [...c.messages, observationMsg, reactionMsg] } : c));

              // Auto hide bubble ONLY if queue is empty later
              // We rely on user clicking or auto-timeout logic elsewhere, but here we just queue.
          } else {
             // Just save observation if no reply
             setCharacters(prev => prev.map(c => c.id === globalShimejiChar.id ? { ...c, messages: [...c.messages, observationMsg] } : c));
          }
      } catch (e) {
          // ignore error
      }
      setShimejiIsThinking(false);
  };

  const handleShimejiDragStart = (e: React.PointerEvent) => {
      // Prevent drag if clicking input or button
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

  // --- Handle Bubble Click (Next Message or Open Input) ---
  const handleShimejiBubbleClick = () => {
      if (shimejiMsgQueue.length > 0) {
          // Play next message
          const next = shimejiMsgQueue[0];
          setShimejiBubble(next);
          setShimejiMsgQueue(prev => prev.slice(1));
      } else {
          // Toggle input
          setShimejiInputVisible(true);
      }
  };

  // --- NEW: Reply to Shimeji Bubble ---
  const handleShimejiReply = async () => {
      if (!shimejiInputValue.trim() || !globalShimejiChar) return;
      const userText = shimejiInputValue.trim();
      setShimejiInputValue('');
      setShimejiInputVisible(false);
      setShimejiIsThinking(true);

      // 1. Add User Message to History
      const userMsg: Message = {
          id: Date.now().toString(),
          role: 'user',
          content: `[桌面回复] ${userText}`,
          timestamp: Date.now()
      };
      
      // We need to update local state immediately for context
      const updatedCharWithUser = { ...globalShimejiChar, messages: [...globalShimejiChar.messages, userMsg] };
      
      try {
          // 2. Generate AI Reply
          // We use the standard service but with the updated history
          // Construct prompt manually for speed/context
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
              // --- UPDATE: Fix Double Tag Bug ---
              // Strip hallucinated tags if AI adds them
              const cleanReply = reply.replace(/\[桌面回复\]/g, '').trim();

              setShimejiBubble(`（${cleanReply}）`);
              setShimejiMsgQueue([]); // Clear queue on new direct reply to prioritize it
              
              const aiMsg: Message = {
                  id: (Date.now() + 1).toString(),
                  role: 'model',
                  content: `[桌面回复] ${cleanReply}`, // We verify there is only ONE tag now
                  timestamp: Date.now() + 1
              };
              
              // Save both
              setCharacters(prev => prev.map(c => c.id === globalShimejiChar.id ? { ...c, messages: [...c.messages, userMsg, aiMsg] } : c));
          }
      } catch (e) {
          console.error(e);
      }
      setShimejiIsThinking(false);
  };

  // --- Render ---
  const renderHome = () => {
      const bgStyle = settings.wallpaper 
          ? (settings.wallpaper.startsWith('#') ? { backgroundColor: settings.wallpaper } : { backgroundImage: `url(${settings.wallpaper})`, backgroundSize: 'cover', backgroundPosition: 'center' })
          : { backgroundColor: '#fafaf9' };

      return (
          <div className="h-full w-full flex flex-col relative overflow-hidden font-sans animate-fade-in" style={bgStyle}>
             <div className="flex-1 overflow-y-auto p-6 space-y-5 no-scrollbar relative z-10">
                 <div className="bg-white rounded-[24px] shadow-sm border border-stone-100 relative overflow-hidden group">
                     <div className="h-28 bg-stone-200 relative group/banner z-0">
                         {settings.homeConfig?.banner && <img src={settings.homeConfig.banner} className="w-full h-full object-cover" />}
                         <div className="absolute inset-0 bg-black/5 group-hover/banner:bg-black/10 transition flex items-center justify-center opacity-0 group-hover/banner:opacity-100 cursor-pointer pointer-events-none"><i className="fas fa-camera text-white drop-shadow-md"></i></div>
                         <input type="file" accept="image/*" onChange={handleBannerUpload} className="absolute inset-0 opacity-0 cursor-pointer z-10" title="更换背景图"/>
                     </div>
                     <div className="px-6 pb-6 relative z-30">
                         <div className="flex justify-between items-end -mt-10 mb-3">
                             <div className="w-20 h-20 rounded-2xl border-4 border-white shadow-sm relative group/avatar cursor-pointer bg-stone-100 overflow-hidden">
                                  <img src={settings.globalPersona.avatar} className="w-full h-full object-cover" />
                                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition text-white z-20 pointer-events-none"><i className="fas fa-camera"></i></div>
                                  <input type="file" accept="image/*" onChange={handleGlobalAvatarUpload} className="absolute inset-0 opacity-0 cursor-pointer z-30" />
                             </div>
                             <div onClick={() => setEditModal({show: true, title: "修改状态文本", value: settings.homeConfig?.statusText || '', onSave: (val) => updateHomeConfig({ statusText: val })})} className="bg-stone-100 px-3 py-1.5 rounded-full flex items-center gap-2 cursor-pointer hover:bg-stone-200 transition active:scale-95 group/status relative z-30">
                                 <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                                 <span className="text-xs font-bold text-stone-600 max-w-[120px] truncate">{settings.homeConfig?.statusText || 'Set Status'}</span>
                                 <i className="fas fa-pen text-[10px] text-stone-400 opacity-0 group-hover/status:opacity-100"></i>
                             </div>
                         </div>
                         <div className="relative z-30">
                             <div onClick={() => setEditModal({show: true, title: "修改名字", value: settings.globalPersona.name, onSave: (val) => setSettings(prev => ({ ...prev, globalPersona: { ...prev.globalPersona, name: val } }))})} className="font-bold text-2xl text-stone-900 cursor-pointer transition w-fit flex items-center gap-2 group/edit mb-1 hover:text-stone-600 bg-white/50 backdrop-blur-sm rounded px-1 -ml-1">
                                 {settings.globalPersona.name}
                                 <i className="fas fa-pen text-xs text-stone-300 opacity-0 group-hover/edit:opacity-100"></i>
                             </div>
                             <div onClick={() => setEditModal({show: true, title: "修改个性签名", value: settings.homeConfig?.signature || '', onSave: (val) => updateHomeConfig({ signature: val })})} className="text-sm text-stone-500 cursor-pointer transition w-fit flex items-center gap-2 group/edit hover:text-stone-800 bg-white/50 backdrop-blur-sm rounded px-1 -ml-1">
                                 {settings.homeConfig?.signature || '点击设置签名'}
                                 <i className="fas fa-pen text-xs text-stone-300 opacity-0 group-hover/edit:opacity-100"></i>
                             </div>
                         </div>
                     </div>
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                     <div className="grid grid-cols-2 gap-3 h-fit">
                         <button onClick={() => setRoute(AppRoute.WECHAT)} className="aspect-square bg-white rounded-2xl shadow-sm border border-stone-100 flex flex-col items-center justify-center gap-2 active:scale-95 transition hover:shadow-md hover:border-green-100 group"><div className="w-10 h-10 bg-green-50 text-green-600 rounded-xl flex items-center justify-center text-xl group-hover:scale-110 transition"><i className="fas fa-comment"></i></div><span className="text-[10px] font-bold text-stone-600">微信</span></button>
                         <button onClick={() => setRoute(AppRoute.DIARY)} className="aspect-square bg-white rounded-2xl shadow-sm border border-stone-100 flex flex-col items-center justify-center gap-2 active:scale-95 transition hover:shadow-md hover:border-amber-100 group"><div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center text-xl group-hover:scale-110 transition"><i className="fas fa-book"></i></div><span className="text-[10px] font-bold text-stone-600">日记</span></button>
                         <button onClick={() => setRoute(AppRoute.WORLDBOOK)} className="aspect-square bg-white rounded-2xl shadow-sm border border-stone-100 flex flex-col items-center justify-center gap-2 active:scale-95 transition hover:shadow-md hover:border-orange-100 group"><div className="w-10 h-10 bg-orange-50 text-orange-600 rounded-xl flex items-center justify-center text-xl group-hover:scale-110 transition"><i className="fas fa-book-atlas"></i></div><span className="text-[10px] font-bold text-stone-600">世界书</span></button>
                         <button onClick={() => setRoute(AppRoute.SETTINGS)} className="aspect-square bg-white rounded-2xl shadow-sm border border-stone-100 flex flex-col items-center justify-center gap-2 active:scale-95 transition hover:shadow-md hover:border-gray-100 group"><div className="w-10 h-10 bg-gray-50 text-gray-600 rounded-xl flex items-center justify-center text-xl group-hover:scale-110 transition"><i className="fas fa-cog"></i></div><span className="text-[10px] font-bold text-stone-600">设置</span></button>
                         <button onClick={() => setRoute(AppRoute.INTERACT)} className="aspect-square bg-white rounded-2xl shadow-sm border border-stone-100 flex flex-col items-center justify-center gap-2 active:scale-95 transition hover:shadow-md hover:border-indigo-100 group"><div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center text-xl group-hover:scale-110 transition"><i className="fas fa-gamepad"></i></div><span className="text-[10px] font-bold text-stone-600">互动</span></button>
                         <button onClick={() => setRoute(AppRoute.READING)} className="aspect-square bg-white rounded-2xl shadow-sm border border-stone-100 flex flex-col items-center justify-center gap-2 active:scale-95 transition hover:shadow-md hover:border-emerald-100 group"><div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center text-xl group-hover:scale-110 transition"><i className="fas fa-leaf"></i></div><span className="text-[10px] font-bold text-stone-600">绿茶小说</span></button>
                     </div>
                     <div className="relative h-full min-h-[160px] flex items-center justify-center pl-2">
                         <div className="absolute inset-0 bg-stone-200 rounded-[28px] rotate-6 opacity-40 transform scale-90 translate-x-2 translate-y-2"></div>
                         <div className="relative bg-white p-2 pb-6 shadow-[0_8px_30px_rgb(0,0,0,0.08)] -rotate-2 transform transition hover:rotate-0 hover:scale-105 duration-300 w-full flex flex-col items-center rounded-lg border border-stone-50 h-full justify-center">
                             <div className="w-8 h-8 absolute -top-3 left-1/2 -translate-x-1/2 z-20"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-stone-600 drop-shadow-sm"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.182 15.182a4.5 4.5 0 01-6.364 0M21 12a9 9 0 11-18 0 9 9 0 0118 0zM9.75 9.75c0 .414-.168.75-.375.75S9 10.164 9 9.75 9.168 9 9.375 9s.375.336.375.75zm-.375 0h.008v.015h-.008V9.75zm5.625 0c0 .414-.168.75-.375.75s-.375-.336-.375-.75.168-.75.375-.75.375.336.375.75zm-.375 0h.008v.015h-.008V9.75z" /></svg></div>
                             <div className="bg-stone-100 w-full aspect-square mb-3 relative group cursor-pointer overflow-hidden rounded-sm">
                                 {settings.homeConfig?.polaroid?.image && <img src={settings.homeConfig.polaroid.image} className="w-full h-full object-cover" />}
                                 <input type="file" accept="image/*" onChange={handlePolaroidUpload} className="absolute inset-0 opacity-0 cursor-pointer z-20" />
                                 <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white pointer-events-none transition z-10"><i className="fas fa-camera"></i></div>
                             </div>
                             <div onClick={() => setEditModal({show: true, title: "修改拍立得文字", value: settings.homeConfig?.polaroid?.text || '', onSave: (val) => updateHomeConfig({ polaroid: { ...(settings.homeConfig?.polaroid || {image:''}), text: val } })})} className="font-handwriting text-stone-600 text-sm text-center cursor-pointer hover:text-stone-900 truncate w-full px-1 hover:bg-stone-50 rounded">{settings.homeConfig?.polaroid?.text || 'Memories'}</div>
                         </div>
                     </div>
                 </div>
                 <div className="mt-2">
                     <div className="flex justify-between items-center px-1 mb-3"><span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest flex items-center gap-1"><i className="fas fa-history"></i> Moments</span></div>
                     <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar px-1 snap-x">
                         {(settings.homeConfig?.albumImages || []).map((img, idx) => (<div key={idx} className="relative min-w-[90px] h-[90px] rounded-xl overflow-hidden shadow-sm shrink-0 snap-start border border-stone-100 group"><img src={img} className="w-full h-full object-cover" /><input type="file" accept="image/*" onChange={(e) => handleAlbumUpload(idx, e)} className="absolute inset-0 opacity-0 cursor-pointer z-20" /><div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white pointer-events-none z-10"><i className="fas fa-pen"></i></div></div>))}
                         <div className="min-w-[90px] h-[90px] rounded-xl border-2 border-dashed border-stone-200 flex items-center justify-center text-stone-300"><i className="fas fa-plus"></i></div>
                     </div>
                 </div>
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
    <div className={`relative overflow-hidden font-sans flex flex-col bg-black text-stone-800 shadow-2xl transition-all duration-300 ${settings.fullScreenMode ? 'w-full h-full rounded-none border-0' : 'w-[375px] h-[812px] rounded-[40px] border-8 border-gray-900'}`}>
       <div className="h-8 px-6 flex justify-between items-center text-xs font-bold text-stone-600 bg-white/80 backdrop-blur-md relative z-50 shrink-0"><span>{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span><div className="flex gap-2 items-center"><i className="fas fa-signal"></i><i className="fas fa-wifi"></i><i className="fas fa-battery-half"></i></div></div>
       
       <div className="flex-1 overflow-hidden relative bg-white">
          {route === AppRoute.HOME && renderHome()}
          {/* PASSING handleGlobalMessageInterceptor DOWN TO WECHAT APP */}
          {route === AppRoute.WECHAT && <WeChatApp settings={settings} onUpdateSettings={setSettings} characters={characters} onUpdateCharacters={setCharacters} worldBooks={worldBooks} onClose={() => setRoute(AppRoute.HOME)} onMessageSent={handleGlobalMessageInterceptor} />}
          {route === AppRoute.DIARY && <DiaryApp settings={settings} onUpdateSettings={setSettings} characters={characters} onUpdateCharacters={setCharacters} onClose={() => setRoute(AppRoute.HOME)} />}
          {route === AppRoute.SETTINGS && <SettingsApp settings={settings} updateSettings={setSettings} characters={characters} onUpdateCharacters={setCharacters} worldBooks={worldBooks} onUpdateWorldBooks={setWorldBooks} onClose={() => setRoute(AppRoute.HOME)} />}
          {route === AppRoute.WORLDBOOK && <WorldBookApp worldBooks={worldBooks} onUpdateWorldBooks={setWorldBooks} onClose={() => setRoute(AppRoute.HOME)} />}
          {route === AppRoute.INTERACT && <InteractApp settings={settings} onUpdateSettings={setSettings} characters={characters} onUpdateCharacters={setCharacters} onClose={() => setRoute(AppRoute.HOME)} />}
          {route === AppRoute.READING && renderPlaceholderApp('绿茶小说', 'fa-leaf', 'text-emerald-600')}
       </div>

       {/* --- GLOBAL SHIMEJI LAYER --- */}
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
