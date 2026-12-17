import React, { useState } from 'react';
import { ArrowLeft, Bell, MessageCircle, Send } from 'lucide-react';
import { MessageThread } from '../types/nexora';

interface MessagesViewProps {
  threads: MessageThread[];
  unreadTotal: number;
  onSendMessage: (threadId: string, text: string) => void;
  onMarkThreadRead: (threadId: string) => void;
}

export function MessagesView({
  threads,
  unreadTotal,
  onSendMessage,
  onMarkThreadRead,
}: MessagesViewProps) {
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    threads[0]?.id ?? null
  );
  const [draftMsg, setDraftMsg] = useState('');

  const activeThread = threads.find((t) => t.id === selectedThreadId);

  const handleOpenThread = (id: string) => {
    setSelectedThreadId(id);
    onMarkThreadRead(id);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draftMsg.trim()) return;
    onSendMessage(activeThread.id, draftMsg.trim());
    setDraftMsg('');
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-white text-neutral-950 pb-20 flex flex-col">
      <header className="sticky top-0 z-20 bg-white border-b border-neutral-200">
        <div className="max-w-5xl mx-auto h-14 px-4 flex items-center justify-between">
          <div className="w-9" />
          <h1 className="font-display font-bold text-base">
            Messages{' '}
            {unreadTotal > 0 && (
              <span className="text-xs font-bold text-[#FE2C55] ml-1">
                ({unreadTotal > 99 ? '99+' : unreadTotal})
              </span>
            )}
          </h1>
          <div className="w-9" />
        </div>
      </header>

      <div className="max-w-5xl w-full mx-auto flex-1 grid md:grid-cols-5 border-x border-neutral-100">
        {/* Thread list */}
        <div
          className={`md:col-span-2 border-r border-neutral-200 divide-y divide-neutral-100 ${
            selectedThreadId ? 'hidden md:block' : 'block'
          }`}
        >
          {threads.map((thread) => {
            const isSelected = thread.id === selectedThreadId;
            return (
              <button
                key={thread.id}
                type="button"
                onClick={() => handleOpenThread(thread.id)}
                className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  isSelected ? 'bg-neutral-100' : 'hover:bg-neutral-50'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 font-display font-bold text-sm ${
                    thread.category === 'activity'
                      ? 'bg-[#FE2C55]/12 text-[#FE2C55]'
                      : 'bg-neutral-950 text-white'
                  }`}
                >
                  {thread.category === 'activity' ? (
                    <Bell className="w-5 h-5" />
                  ) : (
                    thread.name.slice(0, 2).toUpperCase()
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-neutral-950 truncate">
                      {thread.name}
                    </span>
                    <span className="text-[11px] text-neutral-400 shrink-0">
                      {thread.timeAgo}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 truncate mt-0.5">
                    {thread.lastMessage}
                  </p>
                </div>

                {thread.unreadCount > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FE2C55] text-white text-[10px] font-bold flex items-center justify-center">
                    {thread.unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Conversation View */}
        <div
          className={`md:col-span-3 flex flex-col bg-neutral-50 ${
            selectedThreadId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {activeThread ? (
            <>
              <div className="h-14 px-4 bg-white border-b border-neutral-200 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedThreadId(null)}
                  className="md:hidden w-9 h-9 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div>
                  <div className="font-bold text-sm">{activeThread.name}</div>
                  <div className="text-xs text-neutral-500">
                    {activeThread.handle}
                  </div>
                </div>
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto min-h-[300px]">
                {activeThread.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.sender === 'me' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-sm ${
                        msg.sender === 'me'
                          ? 'bg-[#FE2C55] text-white rounded-br-sm'
                          : 'bg-white border border-neutral-200 text-neutral-900 rounded-bl-sm'
                      }`}
                    >
                      <p>{msg.text}</p>
                      <span
                        className={`block text-[10px] mt-1 ${
                          msg.sender === 'me'
                            ? 'text-white/75'
                            : 'text-neutral-400'
                        }`}
                      >
                        {msg.time}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSubmit}
                className="p-3 bg-white border-t border-neutral-200 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draftMsg}
                  onChange={(e) => setDraftMsg(e.target.value)}
                  placeholder="Écrire un message..."
                  className="flex-1 h-11 px-4 rounded-xl bg-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#FE2C55]"
                />
                <button
                  type="submit"
                  aria-label="Envoyer"
                  className="w-11 h-11 rounded-xl bg-[#FE2C55] text-white flex items-center justify-center cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-400">
              <MessageCircle className="w-10 h-10 mb-2" />
              <p className="text-sm">Sélectionnez une conversation</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
