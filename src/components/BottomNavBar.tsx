import React from 'react';
import { Home, MessageCircle, Plus, User, Users, Wallet } from 'lucide-react';
import { AppTab } from '../types/nexora';

interface BottomNavBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  unreadMessagesCount: number;
  isDarkTheme: boolean;
  isOwner?: boolean;
}

export function BottomNavBar({
  activeTab,
  onSelectTab,
  unreadMessagesCount,
  isDarkTheme,
  isOwner = false,
}: BottomNavBarProps) {
  const badgeText = unreadMessagesCount > 99 ? '99+' : String(unreadMessagesCount);

  return (
    <nav
      aria-label="Navigation principale"
      className={`fixed bottom-0 left-0 right-0 z-40 border-t pb-[env(safe-area-inset-bottom)] transition-colors ${
        isDarkTheme
          ? 'bg-black/95 border-neutral-800 text-white'
          : 'bg-white/95 border-neutral-200 text-neutral-900'
      } backdrop-blur-md`}
    >
      <div className="max-w-xl mx-auto h-16 px-2 grid grid-cols-5 items-center">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-opacity cursor-pointer ${
            activeTab === 'home'
              ? 'opacity-100 font-semibold'
              : 'opacity-60 hover:opacity-90'
          }`}
        >
          <Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.5 : 1.9} />
          <span className="text-[11px] leading-none whitespace-nowrap">Accueil</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('friends')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-opacity cursor-pointer ${
            activeTab === 'friends'
              ? 'opacity-100 font-semibold'
              : 'opacity-60 hover:opacity-90'
          }`}
        >
          <Users className="w-5 h-5" strokeWidth={activeTab === 'friends' ? 2.5 : 1.9} />
          <span className="text-[11px] leading-none whitespace-nowrap">Amis</span>
        </button>

        <div className="flex items-center justify-center">
          {isOwner ? (
            <button
              type="button"
              onClick={() => onSelectTab('owner_earnings')}
              aria-label="Paiements et Gains"
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-opacity cursor-pointer ${
                activeTab === 'owner_earnings' || activeTab === 'owner_connect'
                  ? 'opacity-100 font-semibold text-[#FE2C55]'
                  : 'opacity-80 hover:opacity-100'
              }`}
            >
              <Wallet
                className="w-5 h-5"
                strokeWidth={
                  activeTab === 'owner_earnings' || activeTab === 'owner_connect'
                    ? 2.5
                    : 2
                }
              />
              <span className="text-[11px] leading-none whitespace-nowrap">
                Paiements
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectTab('create')}
              aria-label="Créer une vidéo"
              className="relative w-12 h-8 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <span className="absolute left-0 w-9 h-8 rounded-lg bg-[#25F4EE]" />
              <span className="absolute right-0 w-9 h-8 rounded-lg bg-[#FE2C55]" />
              <span
                className={`relative z-10 w-9 h-8 rounded-lg flex items-center justify-center ${
                  isDarkTheme ? 'bg-white text-black' : 'bg-neutral-950 text-white'
                }`}
              >
                <Plus className="w-5 h-5" strokeWidth={2.75} />
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('messages')}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-opacity cursor-pointer ${
            activeTab === 'messages'
              ? 'opacity-100 font-semibold'
              : 'opacity-60 hover:opacity-90'
          }`}
        >
          <div className="relative">
            <MessageCircle
              className="w-5 h-5"
              strokeWidth={activeTab === 'messages' ? 2.5 : 1.9}
            />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1.5 -right-3.5 min-w-[24px] h-4 px-1 rounded-full bg-[#FE2C55] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {badgeText}
              </span>
            )}
          </div>
          <span className="text-[11px] leading-none whitespace-nowrap">Messages</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-opacity cursor-pointer ${
            activeTab === 'profile' ||
            activeTab === 'studio' ||
            activeTab === 'monetization' ||
            activeTab === 'payments' ||
            activeTab === 'creator_earnings' ||
            activeTab === 'settings'
              ? 'opacity-100 font-semibold'
              : 'opacity-60 hover:opacity-90'
          }`}
        >
          <User
            className="w-5 h-5"
            strokeWidth={
              activeTab === 'profile' ||
              activeTab === 'studio' ||
              activeTab === 'monetization' ||
              activeTab === 'payments' ||
              activeTab === 'creator_earnings' ||
              activeTab === 'settings'
                ? 2.5
                : 1.9
            }
          />
          <span className="text-[11px] leading-none whitespace-nowrap">Profil</span>
        </button>
      </div>
    </nav>
  );
}
