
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

    const handleCreate = () => {
        const newBook: WorldBook = {
            id: Date.now().toString(),
            title: '新世界书',
            content: '在此输入世界观、设定、规则...'
        };
        onUpdateWorldBooks([newBook, ...worldBooks]);
        setEditingBookId(newBook.id);
        setEditTitle(newBook.title);
        setEditContent(newBook.content);
    };

    const handleSave = () => {
        if (!editingBookId) return;
        const updated = worldBooks.map(b => b.id === editingBookId ? { ...b, title: editTitle, content: editContent } : b);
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
    };

    if (editingBookId) {
        return (
            <div className="h-full bg-stone-900 text-stone-200 flex flex-col font-serif animate-fade-in relative">
                <div className="p-4 bg-stone-800 border-b border-stone-700 flex justify-between items-center sticky top-0 z-10">
                    <button onClick={() => setEditingBookId(null)} className="text-stone-400 hover:text-white"><i className="fas fa-chevron-left"></i> 返回</button>
                    <input 
                        value={editTitle} 
                        onChange={e => setEditTitle(e.target.value)} 
                        className="bg-transparent text-center font-bold text-lg text-white focus:outline-none border-b border-transparent focus:border-stone-500 w-1/2"
                        placeholder="标题"
                    />
                    <button onClick={handleSave} className="bg-stone-200 text-stone-900 px-4 py-1 rounded font-bold text-sm hover:bg-white transition">保存</button>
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

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 gap-4 content-start">
                {worldBooks.length === 0 && (
                    <div className="col-span-2 text-center text-stone-600 mt-20 flex flex-col items-center gap-2">
                        <i className="fas fa-book-open text-4xl opacity-30"></i>
                        <span className="text-sm">暂无世界书，点击右上角创建</span>
                    </div>
                )}
                {worldBooks.map(book => (
                    <div key={book.id} onClick={() => handleEditStart(book)} className="bg-[#2d2d2d] rounded-xl p-4 border border-stone-700 shadow-lg hover:border-amber-700 hover:bg-[#333] transition cursor-pointer group relative h-40 flex flex-col">
                        <div className="font-bold text-base text-amber-500 mb-2 truncate font-serif">{book.title}</div>
                        <div className="text-xs text-stone-400 line-clamp-4 leading-relaxed font-mono opacity-80 flex-1 whitespace-pre-wrap">
                            {book.content}
                        </div>
                        <button 
                            onClick={(e) => { e.stopPropagation(); handleDelete(book.id); }} 
                            className="absolute top-2 right-2 text-stone-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition p-1"
                        >
                            <i className="fas fa-trash"></i>
                        </button>
                        <div className="mt-2 pt-2 border-t border-stone-700/50 flex justify-between items-center text-[10px] text-stone-600">
                            <span>{book.content.length} 字符</span>
                            <i className="fas fa-pen"></i>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default WorldBookApp;
