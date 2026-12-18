import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  Briefcase,
  ChevronRight,
  Crown,
  Eye,
  Heart,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { OwnerLedgerState, OwnerRevenueCategory, UserProfile } from '../types/nexora';
import {
  formatFcfaAmount,
  formatLocalAmount,
  formatUsdAmount,
  formatUsdAsLocal,
  getCountryByCode,
} from '../data/countriesAndPayments';
import { VerifiedBadge } from './NexoraLogo';

interface StudioViewProps {
  profile: UserProfile;
  ownerLedger?: OwnerLedgerState;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onBack: () => void;
  onOpenRewards: () => void;
  onOpenOwnerEarnings: () => void;
  onOpenOwnerConnect?: () => void;
  onOpenCreatorEarnings: () => void;
  onOpenUserPayModal: (category: OwnerRevenueCategory) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => Promise<void> | void;
}

type StudioPanel = 'overview' | 'activities' | 'shop' | 'subscription';

export function StudioView({
  profile,
  ownerLedger,
  isAuthenticated,
  onRequireAuth,
  onBack,
  onOpenRewards,
  onOpenOwnerEarnings,
  onOpenOwnerConnect,
  onOpenCreatorEarnings,
  onOpenUserPayModal,
  onUpdateProfile,
}: StudioViewProps) {
  const [period, setPeriod] = useState<'7j' | '30j'>('7j');
  const [activePanel, setActivePanel] = useState<StudioPanel>('overview');
  const [savingPro, setSavingPro] = useState(false);

  const isOwnerAccount = profile.role === 'owner';
  const isProAccount = isOwnerAccount || Boolean(profile.isProfessional);
  const isVerifiedAccount = isOwnerAccount || Boolean(profile.isVerified);
  const activeCategory =
    profile.proCategory ||
    (isOwnerAccount ? 'Propriétaire & Fondateur' : 'Créateur vidéo');

  const country = getCountryByCode(profile.countryCode);

  const viewsVal = profile.monthlyViewsCount.toLocaleString('fr-FR');
  const netFollowersVal = profile.followersCount.toLocaleString('fr-FR');
  const likesVal = profile.likesCount.toLocaleString('fr-FR');

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-neutral-50 text-neutral-950 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-neutral-200">
        <div className="max-w-4xl mx-auto h-14 px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={activePanel === 'overview' ? onBack : () => setActivePanel('overview')}
            aria-label="Retour"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-neutral-100 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <h1 className="font-display font-bold text-base">
            {activePanel === 'overview'
              ? 'NEXORA Studio'
              : activePanel === 'activities'
                ? 'Activités'
                : activePanel === 'shop'
                  ? 'NEXORA Shop'
                  : 'Abonnement'}
          </h1>

          <div className="w-10" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        {activePanel === 'overview' && (
          <>
            {isOwnerAccount && ownerLedger ? (
              <section className="bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-bold text-base text-neutral-950">
                      Argent des paiements — Propriétaire
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Publicités, Abonnements, Cadeaux LIVE et Boutique uniquement
                    </p>
                  </div>
                  <Wallet className="w-5 h-5 text-black shrink-0" />
                </div>
                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-neutral-500">
                      Solde des paiements
                    </div>
                    <div className="font-display font-extrabold text-2xl font-mono-num text-neutral-950 mt-0.5">
                      {(() => {
                        const oc = getCountryByCode(ownerLedger.config.ownerCountryCode);
                        const isFcfa = oc.currency === 'XOF' || oc.currency === 'XAF';
                        return isFcfa
                          ? formatFcfaAmount(ownerLedger.totalBalanceUsd)
                          : formatUsdAsLocal(ownerLedger.totalBalanceUsd, oc.code);
                      })()}
                    </div>
                    <div className="text-xs font-medium text-neutral-500 font-mono-num">
                      {formatUsdAmount(ownerLedger.totalBalanceUsd)} USD
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenOwnerEarnings}
                    className="h-10 px-4 rounded-xl bg-black text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Ouvrir Mes Gains
                  </button>
                </div>
              </section>
            ) : (
              /* Analytics KPI Header + Period Switcher */
              <section className="bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-base text-neutral-950">
                      Données analytiques
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Performances du compte {profile.handle}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-100">
                    <button
                      type="button"
                      onClick={() => setPeriod('7j')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        period === '7j'
                          ? 'bg-white text-neutral-950 shadow-xs'
                          : 'text-neutral-600'
                      }`}
                    >
                      7 jours
                    </button>
                    <button
                      type="button"
                      onClick={() => setPeriod('30j')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        period === '30j'
                          ? 'bg-white text-neutral-950 shadow-xs'
                          : 'text-neutral-600'
                      }`}
                    >
                      30 jours
                    </button>
                  </div>
                </div>

                {/* Exact 3 KPI Cards: Vues, Followers nets, J'aime */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80">
                    <div className="flex items-center gap-1.5 text-xs text-neutral-500 font-medium">
                      <Eye className="w-3.5 h-3.5 text-[#FE2C55]" />
                      <span>Vues</span>
                    </div>
                    <div className="mt-2 font-display font-extrabold text-xl sm:text-2xl font-mono-num text-neutral-950">
                      {viewsVal}
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-emerald-600">
                      +18,4 %
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80">
                    <div className="flex items-center gap-1.5 text-xs text-neutral-500 font-medium">
                      <UserPlus className="w-3.5 h-3.5 text-[#FE2C55]" />
                      <span>Followers nets</span>
                    </div>
                    <div className="mt-2 font-display font-extrabold text-xl sm:text-2xl font-mono-num text-neutral-950">
                      {netFollowersVal}
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-emerald-600">
                      +12,1 %
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80">
                    <div className="flex items-center gap-1.5 text-xs text-neutral-500 font-medium">
                      <Heart className="w-3.5 h-3.5 text-[#FE2C55]" />
                      <span>J&apos;aime</span>
                    </div>
                    <div className="mt-2 font-display font-extrabold text-xl sm:text-2xl font-mono-num text-neutral-950">
                      {likesVal}
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-emerald-600">
                      +9,6 %
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Compte Professionnel & Certification */}
            <section className="bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-neutral-950 text-[#20D5EC] flex items-center justify-center shrink-0">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-neutral-950 flex items-center gap-1.5">
                      <span className="truncate">Compte Professionnel &amp; Certification</span>
                      {isVerifiedAccount && <VerifiedBadge size={16} />}
                    </div>
                    <p className="text-xs text-neutral-500">
                      {isOwnerAccount
                        ? 'Compte Propriétaire certifié automatiquement sur toute la plateforme.'
                        : isVerifiedAccount
                          ? `Compte certifié (${activeCategory}) · Badge affiché publiquement.`
                          : isProAccount
                            ? 'Mode professionnel actif : vous pouvez maintenant certifier votre compte.'
                            : 'Activez le compte professionnel pour débloquer la certification du compte.'}
                    </p>
                  </div>
                </div>

                {!isOwnerAccount && (
                  <button
                    type="button"
                    disabled={savingPro}
                    onClick={async () => {
                      if (!isAuthenticated) {
                        onRequireAuth();
                        return;
                      }
                      setSavingPro(true);
                      try {
                        const nextPro = !isProAccount;
                        await onUpdateProfile({
                          isProfessional: nextPro,
                          proCategory: activeCategory,
                          isVerified: nextPro ? isVerifiedAccount : false,
                        });
                      } finally {
                        setSavingPro(false);
                      }
                    }}
                    className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                      isProAccount
                        ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-900'
                        : 'bg-black hover:bg-neutral-800 text-white'
                    }`}
                  >
                    {isProAccount ? 'Mode Pro activé' : 'Activer Compte Pro'}
                  </button>
                )}
              </div>

              {isProAccount && (
                <div className="pt-3 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1">
                    <label
                      htmlFor="studio-pro-cat"
                      className="text-xs font-semibold text-neutral-600 shrink-0"
                    >
                      Catégorie :
                    </label>
                    <select
                      id="studio-pro-cat"
                      value={activeCategory}
                      disabled={savingPro}
                      onChange={async (e) => {
                        if (!isAuthenticated) {
                          onRequireAuth();
                          return;
                        }
                        setSavingPro(true);
                        try {
                          await onUpdateProfile({
                            isProfessional: true,
                            proCategory: e.target.value,
                            isVerified: isVerifiedAccount,
                          });
                        } finally {
                          setSavingPro(false);
                        }
                      }}
                      className="h-9 px-3 rounded-xl border border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-900"
                    >
                      {isOwnerAccount && (
                        <option value="Propriétaire & Fondateur">
                          Propriétaire &amp; Fondateur
                        </option>
                      )}
                      <option value="Créateur vidéo">Créateur vidéo</option>
                      <option value="Sport & Football">Sport &amp; Football</option>
                      <option value="Média / LIVE">Média / LIVE</option>
                      <option value="Entreprise / Marque">Entreprise / Marque</option>
                      <option value="Artiste / Musique">Artiste / Musique</option>
                    </select>
                  </div>

                  {isOwnerAccount ? (
                    <div className="h-9 px-3.5 rounded-xl bg-[#20D5EC]/15 text-[#0e7490] text-xs font-bold inline-flex items-center gap-1.5 shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Propriétaire Certifié</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={savingPro}
                      onClick={async () => {
                        if (!isAuthenticated) {
                          onRequireAuth();
                          return;
                        }
                        setSavingPro(true);
                        try {
                          await onUpdateProfile({
                            isProfessional: true,
                            proCategory: activeCategory,
                            isVerified: !isVerifiedAccount,
                          });
                        } finally {
                          setSavingPro(false);
                        }
                      }}
                      className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${
                        isVerifiedAccount
                          ? 'bg-[#20D5EC]/20 text-[#0e7490] hover:bg-[#20D5EC]/30'
                          : 'bg-[#FE2C55] hover:bg-[#e8244b] text-white'
                      }`}
                    >
                      <VerifiedBadge size={14} />
                      <span>
                        {isVerifiedAccount
                          ? 'Compte certifié ✓'
                          : 'Certifier mon compte'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Studio Tools List */}
            <section className="bg-white rounded-2xl border border-neutral-200 divide-y divide-neutral-100 overflow-hidden">
              {profile.role === 'owner' ? (
                <button
                  type="button"
                  onClick={onOpenOwnerEarnings}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-neutral-950">
                        Mes Gains - Propriétaire
                      </div>
                      <div className="text-xs text-neutral-500">
                        Solde total, Publicités, Abonnements, Cadeaux LIVE &amp; Boutique
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenCreatorEarnings}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-neutral-950">
                        Mes Gains - Créateur
                      </div>
                      <div className="text-xs text-neutral-500">
                        Uniquement vos gains personnels ({profile.handle})
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
                </button>
              )}

              {isOwnerAccount ? (
                onOpenOwnerConnect && (
                  <button
                    type="button"
                    onClick={onOpenOwnerConnect}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center shrink-0">
                        <Settings2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-neutral-950">
                          Connecter mes paiements
                        </div>
                        <div className="text-xs text-neutral-500">
                          Orange Money, Wave, MTN MoMo, Stripe, Paystack
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
                  </button>
                )
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onOpenRewards}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-[#FE2C55]/10 text-[#FE2C55] flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-neutral-950">
                          Programme de récompenses
                        </div>
                        <div className="text-xs text-neutral-500">
                          {profile.identityVerified
                            ? 'Identité vérifiée · Gains actifs par vues'
                            : 'Vérifiez votre pièce d’identité pour être payé par vues'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePanel('activities')}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center shrink-0">
                        <Activity className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-neutral-950">
                          Activités
                        </div>
                        <div className="text-xs text-neutral-500">
                          Portée des vidéos football, rétention et interactions
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setActivePanel('shop')}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-neutral-950">
                      NEXORA Shop
                    </div>
                    <div className="text-xs text-neutral-500">
                      Boutique équipement football &amp; commissions créateur
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setActivePanel('subscription')}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-900 flex items-center justify-center shrink-0">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-neutral-950">
                      Abonnement
                    </div>
                    <div className="text-xs text-neutral-500">
                      Badges VIP pour vos fans et soutien créateur
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
              </button>
            </section>
          </>
        )}

        {activePanel === 'activities' && (
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
            <h2 className="font-display font-bold text-lg">
              Activités &amp; Croissance
            </h2>
            <p className="text-sm text-neutral-600">
              Vos vidéos de plus de 1 minute génèrent 3,4x plus de rétention sur le fil Pour toi.
            </p>
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-neutral-50">
                <span className="text-sm font-medium">Contrôle aérien sous les projecteurs</span>
                <span className="text-xs font-mono-num font-bold text-neutral-900">18 400 vues</span>
              </div>
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-neutral-50">
                <span className="text-sm font-medium">Appuis explosifs entraînement</span>
                <span className="text-xs font-mono-num font-bold text-neutral-900">19 600 vues</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenUserPayModal('ads')}
              className="h-11 px-5 rounded-xl bg-black text-white text-xs font-semibold cursor-pointer"
            >
              Sponsoriser une vidéo (Publicités)
            </button>
          </div>
        )}

        {activePanel === 'shop' && (
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg">NEXORA Shop · Passion Football</h2>
                <p className="text-xs text-neutral-500">
                  Tarifs en {country.currency} ({country.name})
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenUserPayModal('shop')}
                className="px-3.5 py-2 rounded-xl bg-black text-white text-xs font-semibold cursor-pointer"
              >
                Acheter dans la boutique
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onOpenUserPayModal('shop')}
                className="p-4 rounded-xl border border-neutral-200 hover:border-black flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-sm">Maillot NEXORA Édition Nuit</div>
                  <div className="text-xs text-neutral-500 mt-0.5">Paiement direct propriétaire</div>
                </div>
                <div className="font-mono-num font-bold text-sm text-black">
                  {formatLocalAmount(35, country)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onOpenUserPayModal('shop')}
                className="p-4 rounded-xl border border-neutral-200 hover:border-black flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-sm">Ballon Street Freestyle Pro</div>
                  <div className="text-xs text-neutral-500 mt-0.5">Paiement direct propriétaire</div>
                </div>
                <div className="font-mono-num font-bold text-sm text-black">
                  {formatLocalAmount(28, country)}
                </div>
              </button>
            </div>
          </div>
        )}

        {activePanel === 'subscription' && (
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 space-y-4">
            <h2 className="font-display font-bold text-lg">
              Abonnement Créateur
            </h2>
            <p className="text-sm text-neutral-600">
              Proposez un abonnement mensuel à vos fans à{' '}
              <span className="font-bold text-neutral-950">
                {formatLocalAmount(4.99, country)} / mois
              </span>
              . Les paiements arrivent directement dans Mes Gains.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onOpenUserPayModal('subscriptions')}
                className="h-11 px-5 rounded-xl bg-black text-white text-sm font-semibold cursor-pointer"
              >
                Payer un abonnement
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
