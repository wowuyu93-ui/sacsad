
import React, { useState } from 'react';
import { WorldBook } from '../types';

interface WorldBookAppProps {
    worldBooks: WorldBook[];
    onUpdateWorldBooks: (books: WorldBook[]) => void;
    onClose: () => void;
}

const WorldBookApp: React.FC<WorldBookAppProps> = ({ worldBooks, onUpdateWorldBooks, onClose }) => {
    const [editingBookId, setEditingBookId] = useState<string | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [editContent, setEditContent] = useState('');
    const [editPosition, setEditPosition] = useState<'front' | 'back'>('front'); // New Position State

    const handleCreate = () => {
        const newBook: WorldBook = {
            id: Date.now().toString(),
            title: '新世界书',
            content: '在此输入世界观、设定、规则...',
            position: 'front' // Default
        };
        // Add to TOP of list by default
        onUpdateWorldBooks([newBook, ...worldBooks]);
        setEditingBookId(newBook.id);
        setEditTitle(newBook.title);
        setEditContent(newBook.content);
        setEditPosition('front');
    };

    const handleSave = () => {
        if (!editingBookId) return;
        const updated = worldBooks.map(b => b.id === editingBookId ? { ...b, title: editTitle, content: editContent, position: editPosition } : b);
        onUpdateWorldBooks(updated);
        setEditingBookId(null);
    };

    const handleDelete = (id: string) => {
        if (window.confirm("确定删除这本世界书吗？")) {
            onUpdateWorldBooks(worldBooks.filter(b => b.id !== id));
            if (editingBookId === id) setEditingBookId(null);
        }
    };

    const handleEditStart = (book: WorldBook) => {
        setEditingBookId(book.id);
        setEditTitle(book.title);
        setEditContent(book.content);
        setEditPosition(book.position || 'front');
    };

    // --- NEW: REORDER LOGIC ---
    const handleMove = (index: number, direction: 'up' | 'down') => {
        if (direction === 'up' && index === 0) return;
        if (direction === 'down' && index === worldBooks.length - 1) return;
        
        const newBooks = [...worldBooks];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        
        // Swap
        [newBooks[index], newBooks[targetIndex]] = [newBooks[targetIndex], newBooks[index]];
        
        onUpdateWorldBooks(newBooks);
    };

    if (editingBookId) {
        return (
            <div className="h-full bg-stone-900 text-stone-200 flex flex-col font-serif animate-fade-in relative">
                <div className="p-4 bg-stone-800 border-b border-stone-700 flex flex-col sticky top-0 z-10 gap-3">
                    <div className="flex justify-between items-center">
                        <button onClick={() => setEditingBookId(null)} className="text-stone-400 hover:text-white"><i className="fas fa-chevron-left"></i> 返回</button>
                        <input 
                            value={editTitle} 
                            onChange={e => setEditTitle(e.target.value)} 
                            className="bg-transparent text-center font-bold text-lg text-white focus:outline-none border-b border-transparent focus:border-stone-500 w-1/2"
                            placeholder="标题"
                        />
                        <button onClick={handleSave} className="bg-stone-200 text-stone-900 px-4 py-1 rounded font-bold text-sm hover:bg-white transition">保存</button>
                    </div>
                    
                    {/* Position Toggle */}
                    <div className="flex items-center justify-center gap-4 text-xs font-sans">
                        <span className="text-stone-500 font-bold uppercase">Prompt 位置:</span>
                        <button 
                            onClick={() => setEditPosition('front')}
                            className={`px-3 py-1 rounded-full border transition ${editPosition === 'front' ? 'bg-amber-600 border-amber-600 text-white' : 'bg-transparent border-stone-600 text-stone-500 hover:text-stone-300'}`}
                        >
                            前置 (Prompt 末尾/高权重)
                        </button>
                        <button 
                            onClick={() => setEditPosition('back')}
                            className={`px-3 py-1 rounded-full border transition ${editPosition === 'back' ? 'bg-blue-600 border-blue-600 text-white' : 'bg-transparent border-stone-600 text-stone-500 hover:text-stone-300'}`}
                        >
                            后置 (Prompt 开头/背景设定)
                        </button>
                    </div>
                    <div className="text-[10px] text-stone-500 text-center -mt-2">
                        {editPosition === 'front' ? '放在聊天记录之后，紧贴AI回复处，适合规则、破限、NSFW' : '放在最开头，作为世界观背景，适合长期设定'}
                    </div>
                </div>
                <div className="flex-1 p-4 relative">
                    <textarea 
                        value={editContent} 
                        onChange={e => setEditContent(e.target.value)} 
                        className="w-full h-full bg-transparent resize-none focus:outline-none text-stone-300 leading-relaxed text-sm font-mono"
                        placeholder="输入内容..."
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="h-full bg-[#1e1e1e] text-white flex flex-col relative font-sans animate-fade-in">
            <div className="p-4 bg-[#252526] border-b border-stone-800 flex justify-between items-center shadow-md z-10">
                <div className="flex items-center gap-3">
                    <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center transition"><i className="fas fa-home"></i></button>
                    <h1 className="text-xl font-bold flex items-center gap-2"><i className="fas fa-book-atlas text-amber-500"></i> 世界书</h1>
                </div>
                <button onClick={handleCreate} className="w-8 h-8 rounded-full bg-amber-600 text-white flex items-center justify-center shadow hover:bg-amber-500 transition"><i className="fas fa-plus"></i></button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 gap-4 content-start pb-20">
                {worldBooks.length === 0 && (
                    <div className="col-span-2 text-center text-stone-600 mt-20 flex flex-col items-center gap-2">
                        <i className="fas fa-book-open text-4xl opacity-30"></i>
                        <span className="text-sm">暂无世界书，点击右上角创建</span>
                    </div>
                )}
                {worldBooks.map((book, index) => (
                    <div key={book.id} onClick={() => handleEditStart(book)} className="bg-[#2d2d2d] rounded-xl p-4 border border-stone-700 shadow-lg hover:border-amber-700 hover:bg-[#333] transition cursor-pointer group relative h-40 flex flex-col">
                        <div className="flex justify-between items-start mb-2">
                            <div className="font-bold text-base text-amber-500 truncate font-serif flex-1">{book.title}</div>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded border ${book.position === 'back' ? 'border-blue-900 text-blue-400 bg-blue-900/20' : 'border-amber-900 text-amber-400 bg-amber-900/20'}`}>
                                {book.position === 'back' ? '后置' : '前置'}
                            </span>
                        </div>
                        <div className="text-xs text-stone-400 line-clamp-3 leading-relaxed font-mono opacity-80 flex-1 whitespace-pre-wrap">
                            {book.content}
                        </div>
                        
                        <button 
                            onClick={(e) => { e.stopPropagation(); handleDelete(book.id); }} 
                            className="absolute top-2 right-2 text-stone-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition p-1"
                        >
                            <i className="fas fa-trash"></i>
                        </button>

                        <div className="mt-2 pt-2 border-t border-stone-700/50 flex justify-between items-center">
                            <div className="text-[10px] text-stone-600 flex items-center gap-1">
                                <i className="fas fa-pen"></i> {book.content.length}
                            </div>
                            
                            {/* --- MOVE CONTROLS --- */}
                            <div className="flex gap-1">
                                <button 
                                    onClick={(e) => { e.stopPropagation(); handleMove(index, 'up'); }}
                                    disabled={index === 0}
                                    className={`w-6 h-6 flex items-center justify-center rounded bg-stone-800 border border-stone-600 text-stone-400 ${index === 0 ? 'opacity-30 cursor-not-allowed' : 'hover:bg-stone-700 hover:text-white'}`}
                                >
                                    <i className="fas fa-chevron-up text-[10px]"></i>
                                </button>
                                <button 
                                    onClick={(e) => { e.stopPropagation(); handleMove(index, 'down'); }}
                                    disabled={index === worldBooks.length - 1}
                                    className={`w-6 h-6 flex items-center justify-center rounded bg-stone-800 border border-stone-600 text-stone-400 ${index === worldBooks.length - 1 ? 'opacity-30 cursor-not-allowed' : 'hover:bg-stone-700 hover:text-white'}`}
                                >
                                    <i className="fas fa-chevron-down text-[10px]"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default WorldBookApp;
