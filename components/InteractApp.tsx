
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { AppSettings, Novel, Character, Message, MemoryCard } from '../types';
import { generateChatCompletion, interpolatePrompt } from '../services/aiService';

interface InteractAppProps {
    settings: AppSettings;
    onUpdateSettings: (s: AppSettings) => void;
    onClose: () => void;
    characters: Character[];
    onUpdateCharacters: (chars: Character[]) => void;
}

type ViewState = 'DASHBOARD' | 'NOVEL_SHELF' | 'NOVEL_READER';

const THEMES = {
    paper: { bg: '#f7f4eb', text: '#3b3026', name: '羊皮纸' },
    light: { bg: '#ffffff', text: '#1a1a1a', name: '纯净白' },
    green: { bg: '#cce8cf', text: '#2c3e2e', name: '护眼绿' },
    dark: { bg: '#1a1a1a', text: '#a8a29e', name: '夜间' },
};

// Chunk size for pagination
const CHUNK_SIZE = 8000; 

// --- HELPER: Clean Text Function ---
const cleanNovelText = (text: string): string => {
    return text
        // Replace Windows line endings with Unix
        .replace(/\r\n/g, '\n')
        // Replace standalone carriage returns
        .replace(/\r/g, '\n')
        // Remove null bytes and other control chars (except newlines and tabs)
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
        // Replace weird replacement character often found in bad encodings
        .replace(/\uFFFD/g, '')
        // Collapse excessive newlines (max 3)
        .replace(/\n{4,}/g, '\n\n\n')
        // Normalize zero-width spaces
        .replace(/[\u200B-\u200D\uFEFF]/g, '')
        .trim();
};

interface NovelReaderProps {
    novelId: string;
    settings: AppSettings;
    onUpdateSettings: (s: AppSettings) => void;
    onBack: () => void;
    characters: Character[];
    onUpdateCharacters: (chars: Character[]) => void;
}

const NovelReader: React.FC<NovelReaderProps> = ({ novelId, settings, onUpdateSettings, onBack, characters, onUpdateCharacters }) => {
    const novel = (settings.interactConfig?.novels || []).find(n => n.id === novelId);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    
    // UI State
    const [showReaderMenu, setShowReaderMenu] = useState(false);
    
    // Companion State (OPTIMIZED: Use useMemo to prevent flashing on updates)
    const companion = useMemo(() => {
        if (!novel?.companionId) return null;
        return characters.find(c => c.id === novel.companionId) || null;
    }, [novel?.companionId, characters]);
    
    // Bubble State
    const [currentBubble, setCurrentBubble] = useState<string | null>(null);
    
    const [showPetInput, setShowPetInput] = useState(false);
    const [petInputValue, setPetInputValue] = useState('');
    const [isPetThinking, setIsPetThinking] = useState(false);
    const [isSummarizing, setIsSummarizing] = useState(false); 
    const [proactiveCooldown, setProactiveCooldown] = useState(false);
    
    // Draggable State
    const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
    const isDraggingRef = useRef(false);
    const dragStartRef = useRef({ x: 0, y: 0 });
    
    // Config State
    const [summaryThreshold, setSummaryThreshold] = useState(10); 
    
    // Interaction Counter for Memory Sync
    const interactionCountRef = useRef(0);

    // Highlighting State
    const [selectedText, setSelectedText] = useState<string>('');

    // Novel State 
    const [localFontSize, setLocalFontSize] = useState(novel?.fontSize || 18);
    const [localTheme, setLocalTheme] = useState<keyof typeof THEMES>((novel?.theme as keyof typeof THEMES) || 'paper');
    const [currentChunkIndex, setCurrentChunkIndex] = useState(novel?.currentChunkIndex || 0);

    // Derived Data
    const chunks = useMemo(() => {
        if (!novel?.content) return [];
        const result = [];
        for (let i = 0; i < novel.content.length; i += CHUNK_SIZE) {
            result.push(novel.content.slice(i, i + CHUNK_SIZE));
        }
        return result;
    }, [novel?.content]);

    const currentText = chunks[currentChunkIndex] || "";

    const handleTextSelection = () => {
        const selection = window.getSelection();
        const text = selection?.toString().trim();
        if (text && text.length > 0) {
            setSelectedText(text);
            return true; 
        }
        return false;
    };

    const manualCaptureSelection = () => {
        const selection = window.getSelection();
        const text = selection?.toString().trim();
        if (text && text.length > 0) {
            setSelectedText(text);
        } else {
            if (!selectedText) {
                // Flash a bubble
                setCurrentBubble("「没选到字...请先长按选中一段话」");
                setTimeout(() => setCurrentBubble(null), 3000);
            }
        }
    };

    // --- DRAGGABLE LOGIC ---
    const handleDragStart = (e: React.PointerEvent) => {
        if ((e.target as HTMLElement).tagName === 'BUTTON' || (e.target as HTMLElement).tagName === 'INPUT') return;
        isDraggingRef.current = true;
        dragStartRef.current = { x: e.clientX - dragPos.x, y: e.clientY - dragPos.y };
        e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handleDragMove = (e: React.PointerEvent) => {
        if (!isDraggingRef.current) return;
        setDragPos({
            x: e.clientX - dragStartRef.current.x,
            y: e.clientY - dragStartRef.current.y
        });
    };

    const handleDragEnd = (e: React.PointerEvent) => {
        isDraggingRef.current = false;
        e.currentTarget.releasePointerCapture(e.pointerId);
    };

    // --- MEMORY SUMMARIZATION LOGIC ---
    const handleAutoSummarize = async (targetChar: Character) => {
        if (!settings.apiKey) return;
        setIsSummarizing(true);
        try {
            const readingMsgs = targetChar.messages
                .filter(m => m.content.includes('[共读模式'))
                .slice(-(summaryThreshold * 2)) 
                .map(m => `${m.role === 'user' ? '我' : targetChar.name}: ${m.content}`)
                .join('\n');

            if (readingMsgs.length < 20) { setIsSummarizing(false); return; } 

            const prompt = `
[SYSTEM: Memory Archivist]
The user and character "${targetChar.name}" have been reading a novel titled "${novel?.title}" together.
Below is their recent conversation snippet during reading:
"""
${readingMsgs}
"""

[INSTRUCTION]
Summarize this specific reading session interaction into a single "Memory Card".
Format: Pure text, concise (under 100 words).
Focus on: What they discussed about the plot, and their shared emotional reaction.
Start with: "与${targetChar.name}共读《${novel?.title}》时..."
`;
            const summary = await generateChatCompletion([{ role: 'user', content: prompt }], settings);
            
            if (summary) {
                const newMemory: MemoryCard = {
                    id: Date.now().toString(),
                    location: '共读空间',
                    event: `共读《${novel?.title}》`,
                    status: '已归档',
                    content: summary,
                    timestamp: Date.now()
                };
                
                onUpdateCharacters(characters.map(c => c.id === targetChar.id ? { ...c, memories: [newMemory, ...c.memories] } : c));
            }
        } catch (e) {
            console.error("Auto-summarize failed", e);
        }
        setIsSummarizing(false);
    };

    // --- SYNC LOGIC ---
    const syncToMemory = (userContent: string, aiContent: string) => {
        if (!companion) return;
        
        const contextTag = `[共读模式: ${novel?.title || '小说'}]`;
        
        const userMsg: Message = {
            id: Date.now().toString(),
            role: 'user',
            content: `${contextTag} ${userContent}`,
            timestamp: Date.now(),
            mode: 'interact'
        };
        
        const aiMsg: Message = {
            id: (Date.now() + 1).toString(),
            role: 'model',
            content: `${contextTag} ${aiContent}`, 
            timestamp: Date.now() + 1,
            mode: 'interact'
        };

        const updatedChar = { ...companion, messages: [...companion.messages, userMsg, aiMsg] };
        
        // This triggers parent update. Since we use useMemo for 'companion', 
        // the re-render won't cause the image to flash unless the URL changes.
        onUpdateCharacters(characters.map(c => c.id === companion.id ? updatedChar : c));

        interactionCountRef.current += 1;
        if (interactionCountRef.current >= summaryThreshold) {
            interactionCountRef.current = 0;
            handleAutoSummarize(updatedChar);
        }
    };

    const handleProactiveComment = useCallback(async () => {
        // Debounce or prevent rapid firing
        if (!companion || isPetThinking || proactiveCooldown || !settings.apiKey) return;
        
        if (Math.random() > 0.3) return;

        setProactiveCooldown(true);
        setTimeout(() => setProactiveCooldown(false), 120000); 

        setIsPetThinking(true);
        try {
            const visibleTextSnippet = currentText.slice(Math.max(0, currentText.length - 1000));
            
            const prompt = `
[SYSTEM: Roleplay - Proactive Reading Companion]
You are "${companion.name}". Personality: ${companion.personality}.
You are silently reading a novel titled "${novel?.title}" together with the user.
You just read this passage:
"""
${visibleTextSnippet}
"""

[INSTRUCTION]
Suddenly, you want to make a short comment/complaint/observation about what you just read.
1. Be spontaneous. Like "Wow, this protagonist is stupid." or "I love this part!"
2. Keep it very short (under 30 words).
3. Use your persona's tone.
4. If the text is boring, you can complain about being bored.
5. NO JSON. Just the text.
`;
            const reply = await generateChatCompletion([{ role: 'user', content: prompt }], settings);
            if (reply) {
                setIsPetThinking(false);
                const bubbleText = `「${reply.trim()}」`;
                setCurrentBubble(bubbleText); 
                setTimeout(() => setCurrentBubble(null), 8000); // Auto close
                
                const contextTag = `[共读模式: ${novel?.title}]`;
                const aiMsg: Message = {
                    id: Date.now().toString(),
                    role: 'model',
                    content: `${contextTag} (读后感) ${reply}`,
                    timestamp: Date.now(),
                    mode: 'interact'
                };
                
                onUpdateCharacters(characters.map(c => c.id === companion.id ? { ...c, messages: [...c.messages, aiMsg] } : c));
            } else {
                setIsPetThinking(false);
            }
        } catch (e) {
            setIsPetThinking(false);
        }
    }, [companion, isPetThinking, proactiveCooldown, settings.apiKey, currentText, novel?.title, characters, onUpdateCharacters]);

    // Use effect with reduced dependencies to prevent loops
    useEffect(() => {
        handleProactiveComment();
    }, [currentChunkIndex]);

    if (!novel) return <div className="p-10 text-center">小说读取错误</div>;

    const currentTheme = THEMES[localTheme];

    const saveProgress = () => {
        const currentNovels = settings.interactConfig?.novels || [];
        const totalLen = novel.content.length;
        const currentGlobalChar = (currentChunkIndex * CHUNK_SIZE);
        const progressPercent = Math.min(100, (currentGlobalChar / totalLen) * 100);

        const updatedNovels = currentNovels.map(n => {
            if (n.id === novelId) {
                return { 
                    ...n, 
                    currentChunkIndex, 
                    progress: progressPercent, 
                    fontSize: localFontSize, 
                    theme: localTheme, 
                    lastRead: Date.now(),
                    companionId: companion?.id 
                };
            }
            return n;
        });
        onUpdateSettings({
            ...settings,
            interactConfig: { ...settings.interactConfig, novels: updatedNovels }
        });
    };

    const handleChunkChange = (direction: 'next' | 'prev') => {
        if (direction === 'next') {
            if (currentChunkIndex < chunks.length - 1) {
                setCurrentChunkIndex(prev => prev + 1);
                if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
            } else {
                alert("已经读到最后一部分啦！");
            }
        } else {
            if (currentChunkIndex > 0) {
                setCurrentChunkIndex(prev => prev - 1);
                if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
            }
        }
    };

    const handlePetClick = () => {
        if (!showPetInput) {
            setShowPetInput(true);
        } else {
            setShowPetInput(false);
        }
    };

    const handleSendToPet = async () => {
        if (!companion || !petInputValue.trim()) return;
        if (!settings.apiKey) { alert("请先配置 API Key"); return; }
        
        const userMsg = petInputValue;
        setIsPetThinking(true);
        setShowPetInput(false);
        setPetInputValue('');
        
        try {
            let contextContent = "";
            let userPromptPrefix = "";

            if (selectedText) {
                contextContent = selectedText;
                userPromptPrefix = `(User highlighted this text to discuss: "${selectedText}")\n`;
                setSelectedText(''); 
            } else {
                contextContent = currentText.slice(0, 3000) + "..."; 
            }
            
            const prompt = `
[SYSTEM: Roleplay]
You are "${companion.name}". Personality: ${companion.personality}.
You are currently reading a novel WITH the user (Side-by-side).
The user just said: "${userMsg}"

${userPromptPrefix}
The novel content context (current page) is:
"""
${contextContent}
"""

[INSTRUCTION]
1. Reply to the user's comment based on the content above.
2. Keep it short (under 30 words).
3. Be reactive, immersive, and conversational.
4. NO JSON. Just the text.
`;
            const reply = await generateChatCompletion([{ role: 'user', content: prompt }], settings);
            
            if (reply) {
                setIsPetThinking(false);
                setCurrentBubble(`「${reply.trim()}」`);
                setTimeout(() => setCurrentBubble(null), 10000); 
                syncToMemory(userMsg + (userPromptPrefix ? " [引用高亮]" : ""), reply);
            } else {
                setIsPetThinking(false);
            }

        } catch (e) {
            setIsPetThinking(false);
            setCurrentBubble("「...(走神了)」");
        }
    };

    const selectCompanion = (charId: string) => {
        // We update the setting, which updates the prop, which updates useMemo
        const currentNovels = settings.interactConfig?.novels || [];
        const updatedNovels = currentNovels.map(n => n.id === novelId ? { ...n, companionId: charId || undefined } : n);
        onUpdateSettings({
            ...settings,
            interactConfig: { ...settings.interactConfig, novels: updatedNovels }
        });
    };

    useEffect(() => {
        return () => saveProgress();
    }, [currentChunkIndex, localFontSize, localTheme]);

    const handleContainerClick = () => {
        const hasSelection = handleTextSelection();
        if (!hasSelection) {
            setShowReaderMenu(!showReaderMenu);
        }
    };

    return (
        <div 
            className="h-full w-full relative overflow-hidden flex flex-col"
            style={{ backgroundColor: currentTheme.bg, color: currentTheme.text }}
        >
            {localTheme === 'paper' && <div className="absolute inset-0 pointer-events-none opacity-30 mix-blend-multiply bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] z-0"></div>}

            <div 
                ref={scrollContainerRef}
                className="flex-1 w-full overflow-y-auto relative z-10 p-6 overscroll-none"
                onClick={handleContainerClick}
                onMouseUp={handleTextSelection} 
                onTouchEnd={handleTextSelection} 
            >
                <div 
                    className="text-justify leading-loose font-serif whitespace-pre-wrap pb-32 max-w-2xl mx-auto min-h-[101%]"
                    style={{ fontSize: `${localFontSize}px` }}
                >
                    {currentText}
                </div>

                <div className="flex justify-between items-center mt-8 pb-32 border-t border-black/10 pt-6 max-w-2xl mx-auto">
                    <button 
                        onClick={(e) => { e.stopPropagation(); handleChunkChange('prev'); }}
                        disabled={currentChunkIndex === 0}
                        className={`px-4 py-2 rounded-lg font-bold text-sm ${currentChunkIndex === 0 ? 'opacity-30' : 'bg-black/5 hover:bg-black/10'}`}
                    >
                        上一章
                    </button>
                    <span className="text-xs opacity-50 font-mono">
                        {currentChunkIndex + 1} / {chunks.length}
                    </span>
                    <button 
                        onClick={(e) => { e.stopPropagation(); handleChunkChange('next'); }}
                        disabled={currentChunkIndex >= chunks.length - 1}
                        className={`px-4 py-2 rounded-lg font-bold text-sm ${currentChunkIndex >= chunks.length - 1 ? 'opacity-30' : 'bg-black/5 hover:bg-black/10'}`}
                    >
                        下一章
                    </button>
                </div>
            </div>

            {companion && (
                <div 
                    onPointerDown={handleDragStart}
                    onPointerMove={handleDragMove}
                    onPointerUp={handleDragEnd}
                    onPointerCancel={handleDragEnd}
                    className="absolute bottom-6 right-6 z-40 flex flex-col-reverse items-end touch-none gap-2 w-64 max-w-[80vw]"
                    style={{ 
                        transform: `translate(${dragPos.x}px, ${dragPos.y}px)`,
                        cursor: 'move'
                    }}
                >
                    <div 
                        onClick={(e) => { if (!isDraggingRef.current) { e.stopPropagation(); handlePetClick(); } }}
                        className="w-16 h-16 rounded-full border-4 border-white shadow-xl cursor-pointer transition-transform duration-300 hover:scale-105 active:scale-95 relative flex-shrink-0"
                        title={`点击聊天，拖动移动`}
                    >
                        <img src={companion.avatar} className="w-full h-full rounded-full object-cover bg-stone-200 pointer-events-none" />
                        {isSummarizing && (
                            <div className="absolute -top-1 -right-1 w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center animate-spin border-2 border-white" title="正在生成阅读记忆...">
                                <i className="fas fa-sync-alt text-[8px] text-white"></i>
                            </div>
                        )}
                    </div>

                    {showPetInput && (
                        <div 
                            className="mb-1 mr-1 bg-white p-2 rounded-2xl shadow-xl border border-stone-200 animate-fade-in flex flex-col gap-2 w-full cursor-auto"
                            onPointerDown={e => e.stopPropagation()} // Allow text selection/input without dragging
                        >
                            {selectedText && (
                                <div className="bg-amber-50 text-amber-800 text-[10px] p-2 rounded border border-amber-100 flex justify-between items-center">
                                    <span className="truncate max-w-[150px]">已引用: {selectedText}</span>
                                    <button onClick={() => setSelectedText('')} className="text-amber-500"><i className="fas fa-times"></i></button>
                                </div>
                            )}
                            <div className="flex gap-2 items-center">
                                <input 
                                    autoFocus
                                    value={petInputValue}
                                    onChange={e => setPetInputValue(e.target.value)}
                                    className="flex-1 text-xs bg-stone-50 border border-stone-200 rounded px-2 py-1 outline-none"
                                    placeholder={selectedText ? "针对选中文本吐槽..." : "和它一起讨论剧情..."}
                                    onKeyDown={e => { if(e.key === 'Enter') handleSendToPet(); }}
                                />
                                <button onClick={manualCaptureSelection} className="w-6 h-6 bg-stone-200 text-stone-600 rounded-full flex items-center justify-center text-[10px] flex-shrink-0" title="强制引用选中文字"><i className="fas fa-quote-right"></i></button>
                                <button onClick={handleSendToPet} className="w-6 h-6 bg-stone-800 text-white rounded-full flex items-center justify-center text-[10px] flex-shrink-0"><i className="fas fa-paper-plane"></i></button>
                            </div>
                        </div>
                    )}

                    {isPetThinking && (
                         <div className="bg-white text-stone-800 text-xs p-3 rounded-2xl rounded-tr-sm shadow-lg border border-stone-100 animate-fade-in w-fit">
                             <i className="fas fa-ellipsis-h text-stone-400"></i>
                         </div>
                    )}

                    {/* CURRENT BUBBLE ONLY (Simplified) */}
                    {currentBubble && (
                         <div 
                            className="bg-white text-stone-800 text-xs p-3 rounded-2xl rounded-tr-sm shadow-lg max-w-full border border-stone-100 animate-fade-in relative group break-words whitespace-pre-wrap cursor-pointer hover:bg-stone-50 active:scale-95 transition" 
                            onPointerDown={e => e.stopPropagation()}
                            onClick={() => setCurrentBubble(null)}
                         >
                             {currentBubble}
                             <div className="absolute -top-2 -right-2 w-4 h-4 bg-stone-200 rounded-full flex items-center justify-center text-[8px] text-stone-500 opacity-0 group-hover:opacity-100 transition">✕</div>
                         </div>
                    )}
                </div>
            )}

            {!showReaderMenu && !companion && (
                <button 
                    onClick={() => setShowReaderMenu(true)}
                    className="absolute bottom-6 right-6 w-10 h-10 bg-black/5 backdrop-blur-sm rounded-full flex items-center justify-center text-black/30 z-20"
                >
                    <i className="fas fa-bars"></i>
                </button>
            )}

            {showReaderMenu && (
                <div className="absolute inset-0 z-50 flex flex-col justify-between pointer-events-none">
                    <div className="bg-white/95 backdrop-blur shadow-sm p-4 flex items-center justify-between animate-fade-in pointer-events-auto" style={{ color: '#333' }}>
                        <button onClick={() => { saveProgress(); onBack(); }} className="flex items-center gap-1 font-bold text-sm text-stone-600 active:text-stone-900"><i className="fas fa-chevron-left"></i> 书架</button>
                        <span className="font-bold text-sm truncate max-w-[50%] text-stone-800">{novel.title}</span>
                        <button className="text-stone-400"><i className="fas fa-ellipsis-h"></i></button>
                    </div>

                    <div className="flex-1 pointer-events-auto" onClick={() => setShowReaderMenu(false)}></div>

                    <div className="bg-white/95 backdrop-blur shadow-sm p-6 pb-8 flex flex-col gap-6 animate-fade-in pointer-events-auto" style={{ color: '#333' }}>
                        <div className="flex items-center gap-4">
                            <span className="text-xs font-bold text-stone-500">字号</span>
                            <button onClick={() => setLocalFontSize(Math.max(12, localFontSize - 2))} className="w-12 h-10 rounded-xl border border-gray-200 flex items-center justify-center active:bg-gray-100 transition"><span className="text-xs">A-</span></button>
                            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden relative">
                                <div className="absolute top-0 left-0 bottom-0 bg-stone-800 rounded-full transition-all" style={{width: `${Math.min(100, Math.max(0, (localFontSize-12)/24*100))}%`}}></div>
                            </div>
                            <span className="text-xs text-gray-400 w-6 text-center">{localFontSize}</span>
                            <button onClick={() => setLocalFontSize(Math.min(36, localFontSize + 2))} className="w-12 h-10 rounded-xl border border-gray-200 flex items-center justify-center active:bg-gray-100 transition"><span className="text-lg">A+</span></button>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                            {Object.entries(THEMES).map(([key, t]) => (
                                <button 
                                    key={key}
                                    onClick={() => setLocalTheme(key as any)}
                                    className={`flex-1 py-3 rounded-xl text-xs font-bold border transition-all shadow-sm ${localTheme === key ? 'ring-2 ring-stone-400 scale-105 border-transparent' : 'border-gray-200 opacity-80'}`}
                                    style={{ backgroundColor: t.bg, color: t.text }}
                                >
                                    {t.name}
                                </button>
                            ))}
                        </div>
                        
                        <div className="flex items-center justify-between bg-stone-50 p-3 rounded-xl border border-stone-100">
                            <div className="text-xs font-bold text-stone-500">
                                <i className="fas fa-brain mr-1"></i> 自动总结频率
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded">每 {summaryThreshold} 句</span>
                                <input 
                                    type="range" min="3" max="20" step="1" 
                                    value={summaryThreshold} 
                                    onChange={(e) => setSummaryThreshold(parseInt(e.target.value))}
                                    className="w-24 accent-amber-600 h-1.5 bg-stone-200 rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                        </div>

                        <div className="bg-stone-50 p-3 rounded-xl border border-stone-100">
                             <label className="text-xs font-bold text-stone-500 mb-2 block flex items-center gap-1"><i className="fas fa-user-friends"></i> 伴读桌宠 (Shimeji)</label>
                             <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                                 <button 
                                    onClick={() => selectCompanion('')}
                                    className={`flex-shrink-0 px-3 py-2 rounded-lg border text-xs font-bold transition ${!companion ? 'bg-stone-800 text-white border-stone-800' : 'bg-white text-stone-400 border-stone-200'}`}
                                 >
                                     <i className="fas fa-ban mr-1"></i> 无
                                 </button>
                                 {characters.map(c => (
                                     <button 
                                        key={c.id} 
                                        onClick={() => selectCompanion(c.id)}
                                        className={`flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-bold transition-all duration-200 ${companion?.id === c.id ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-sm' : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'}`}
                                     >
                                         <img src={c.avatar} className="w-4 h-4 rounded-full" />
                                         {c.remark}
                                     </button>
                                 ))}
                             </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const InteractApp: React.FC<InteractAppProps> = ({ settings, onUpdateSettings, onClose, characters, onUpdateCharacters }) => {
    const [viewState, setViewState] = useState<ViewState>('DASHBOARD');
    const [activeNovelId, setActiveNovelId] = useState<string | null>(null);
    const [isManaging, setIsManaging] = useState(false); // NEW: Manage mode state
    
    // Import State
    const [isImporting, setIsImporting] = useState(false);
    const [newNovelTitle, setNewNovelTitle] = useState('');
    const [newNovelContent, setNewNovelContent] = useState('');

    const novels = settings.interactConfig?.novels || [];

    const handleImportNovel = () => {
        if (!newNovelTitle || !newNovelContent) {
            alert("请填写标题和内容");
            return;
        }
        
        const newNovel: Novel = {
            id: Date.now().toString(),
            title: newNovelTitle,
            content: newNovelContent,
            progress: 0,
            currentPage: 0,
            currentChunkIndex: 0,
            lastRead: Date.now()
        };

        const updatedNovels = [newNovel, ...novels];
        onUpdateSettings({
            ...settings,
            interactConfig: {
                ...settings.interactConfig,
                novels: updatedNovels
            }
        });

        setIsImporting(false);
        setNewNovelTitle('');
        setNewNovelContent('');
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Auto set title from filename
        setNewNovelTitle(file.name.replace(/\.[^/.]+$/, ""));

        // Helper to read file with specific encoding
        const readFile = (encoding: string) => {
            return new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target?.result as string);
                reader.onerror = reject;
                reader.readAsText(file, encoding);
            });
        };

        // 1. Try UTF-8 first
        readFile('utf-8').then(text => {
            // Check for Mojibake (Replacement Character )
            // If significantly present (e.g. > 1% of content), try GBK
            const replacementCount = (text.match(/\uFFFD/g) || []).length;
            if (replacementCount > text.length * 0.01) { 
                 console.log("Detected possible encoding issue (GBK?), retrying...");
                 return readFile('gbk');
            }
            return text;
        }).then(finalText => {
            setNewNovelContent(cleanNovelText(finalText));
        }).catch(err => {
            console.error("File read error:", err);
            alert("读取文件失败，请检查文件格式。");
        });
    };

    const handleDeleteNovel = (id: string) => {
        if (window.confirm("确定删除这本小说吗？阅读进度将丢失。")) {
            const updatedNovels = novels.filter(n => n.id !== id);
             onUpdateSettings({
                ...settings,
                interactConfig: {
                    ...settings.interactConfig,
                    novels: updatedNovels
                }
            });
        }
    };
    
    const openNovel = (id: string) => {
        setActiveNovelId(id);
        setViewState('NOVEL_READER');
    };

    if (viewState === 'NOVEL_READER' && activeNovelId) {
        return (
            <NovelReader 
                novelId={activeNovelId}
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onBack={() => { setActiveNovelId(null); setViewState('DASHBOARD'); }}
                characters={characters}
                onUpdateCharacters={onUpdateCharacters}
            />
        );
    }

    if (isImporting) {
        return (
            <div className="h-full bg-white flex flex-col animate-fade-in">
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                    <button onClick={() => setIsImporting(false)} className="text-gray-500 font-bold">取消</button>
                    <h2 className="font-bold text-lg">导入小说</h2>
                    <button onClick={handleImportNovel} className="bg-stone-900 text-white px-4 py-1.5 rounded-lg font-bold text-sm">完成</button>
                </div>
                <div className="p-6 space-y-4 flex-1 overflow-y-auto">
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">书名</label>
                        <input 
                            value={newNovelTitle}
                            onChange={e => setNewNovelTitle(e.target.value)}
                            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-stone-800 outline-none focus:border-stone-400"
                            placeholder="输入书名..."
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">文件导入 (.txt)</label>
                        <label className="flex flex-col items-center justify-center w-full h-32 bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:bg-gray-100 transition">
                            <i className="fas fa-file-upload text-2xl text-gray-400 mb-2"></i>
                            <span className="text-xs text-gray-500">点击选择 TXT 文件 (支持 GBK/UTF-8)</span>
                            <input type="file" accept=".txt" onChange={handleFileUpload} className="hidden" />
                        </label>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">内容预览 (仅显示前 10000 字)</label>
                        {/* UPDATE 2: OPTIMIZED TEXTAREA TO PREVENT FREEZE */}
                        <textarea 
                            value={newNovelContent.length > 10000 ? newNovelContent.slice(0, 10000) + '\n... (内容过长，仅展示部分预览，导入后可完整阅读)' : newNovelContent}
                            onChange={e => setNewNovelContent(e.target.value)}
                            className="w-full h-60 p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-stone-400 text-xs font-mono resize-none leading-relaxed"
                            placeholder="在此粘贴小说正文..."
                        />
                        {newNovelContent.length > 10000 && <p className="text-[10px] text-orange-500 font-bold mt-1">⚠️ 文件较大，预览已截断以保持流畅。</p>}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full bg-[#fcfbf9] flex flex-col relative text-stone-800">
             {/* Header */}
             <div className="p-4 border-b border-stone-200 flex items-center justify-between bg-white/80 backdrop-blur sticky top-0 z-10">
                 <div className="flex items-center gap-3">
                     <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-stone-100 flex items-center justify-center transition"><i className="fas fa-home text-stone-500"></i></button>
                     <h1 className="text-xl font-bold flex items-center gap-2"><i className="fas fa-book-reader text-amber-700"></i> 书架</h1>
                 </div>
                 <div className="flex gap-2">
                     <button onClick={() => setIsManaging(!isManaging)} className={`px-3 py-1 rounded-full text-xs font-bold transition ${isManaging ? 'bg-red-100 text-red-600' : 'bg-stone-100 text-stone-500'}`}>
                        {isManaging ? '完成' : '管理'}
                     </button>
                     <button onClick={() => setIsImporting(true)} className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center shadow-lg hover:bg-stone-700 transition"><i className="fas fa-plus"></i></button>
                 </div>
             </div>

             {/* Novel List */}
             <div className="flex-1 overflow-y-auto p-4 grid grid-cols-3 gap-4 content-start">
                 {novels.length === 0 && (
                     <div className="col-span-3 text-center text-stone-400 mt-20 flex flex-col items-center gap-2">
                         <i className="fas fa-book text-4xl opacity-20"></i>
                         <span className="text-sm font-bold">书架空空如也</span>
                         <button onClick={() => setIsImporting(true)} className="mt-2 px-4 py-2 bg-stone-100 rounded-full text-xs font-bold text-stone-600">导入一本</button>
                     </div>
                 )}
                 {novels.map(novel => (
                     <div key={novel.id} className={`group relative flex flex-col gap-2 cursor-pointer ${isManaging ? 'animate-pulse' : ''}`} onClick={() => !isManaging && openNovel(novel.id)}>
                         <div className="aspect-[2/3] bg-white rounded-lg shadow-md border border-stone-200 overflow-hidden relative transition-transform group-hover:-translate-y-1 group-hover:shadow-lg">
                             {/* Cover simulation */}
                             <div className="h-full w-full bg-[#f5f5f0] flex flex-col p-3 relative">
                                 <div className="border-l-2 border-stone-300 h-full pl-1 flex flex-col">
                                     <div className="font-serif font-bold text-stone-800 text-sm line-clamp-3 leading-tight">{novel.title}</div>
                                     <div className="mt-auto text-[10px] text-stone-400 font-mono">{(novel.progress || 0).toFixed(0)}%</div>
                                 </div>
                                 {/* Decorative Lines */}
                                 <div className="absolute top-0 right-2 w-[1px] h-full bg-stone-100"></div>
                             </div>
                             
                             {/* Delete Button (Modified for Managing Mode) */}
                             <button 
                                onClick={(e) => { e.stopPropagation(); handleDeleteNovel(novel.id); }}
                                className={`absolute top-1 right-1 w-6 h-6 bg-white/90 rounded-full flex items-center justify-center text-red-500 shadow-sm transition z-20 ${isManaging ? 'opacity-100 scale-110' : 'opacity-0 group-hover:opacity-100'}`}
                             >
                                 <i className="fas fa-trash text-xs"></i>
                             </button>
                             {/* Click shield in managing mode */}
                             {isManaging && <div className="absolute inset-0 bg-white/20 z-10"></div>}
                         </div>
                         <div className="text-center">
                             <div className="text-xs font-bold text-stone-700 truncate px-1">{novel.title}</div>
                         </div>
                     </div>
                 ))}
             </div>
        </div>
    );
};

export default InteractApp;
