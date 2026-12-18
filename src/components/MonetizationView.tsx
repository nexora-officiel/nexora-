import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clapperboard,
  Eye,
  FileBadge2,
  IdCard,
  ShieldCheck,
  TrendingUp,
  Upload,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CreatorEarningsState,
  IdentityDocType,
  UserProfile,
  VideoPost,
} from '../types/nexora';
import {
  formatLocalAmount,
  formatUsdAmount,
  formatUsdAsLocal,
  getCountryByCode,
} from '../data/countriesAndPayments';

interface MonetizationViewProps {
  profile: UserProfile;
  videos?: VideoPost[];
  creatorLedger?: CreatorEarningsState;
  creatorBalanceUsd: number;
  onBack: () => void;
  onToggleNotify: () => void;
  onSimulateCriteriaReached: () => void;
  onVerifyIdentity: (docType: IdentityDocType, photoDataUrl: string) => void;
  onOpenWithdraw: () => void;
}

const DOC_OPTIONS: Array<{
  id: IdentityDocType;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'carte_identite',
    label: "Carte d'identité",
    subtitle: 'Recto bien lisible dans le cadre',
  },
  {
    id: 'visa',
    label: 'Visa',
    subtitle: 'Page complète du visa',
  },
  {
    id: 'passeport',
    label: 'Passeport',
    subtitle: 'Page photo et bande MRZ',
  },
];

export function MonetizationView({
  profile,
  videos = [],
  creatorLedger,
  creatorBalanceUsd,
  onBack,
  onToggleNotify,
  onSimulateCriteriaReached,
  onVerifyIdentity,
  onOpenWithdraw,
}: MonetizationViewProps) {
  const country = getCountryByCode(profile.countryCode);

  const followersTarget = 10000;
  const viewsTarget = 100000;

  const myVideos = useMemo(
    () =>
      videos.filter(
        (v) => v.authorHandle.toLowerCase() === profile.handle.toLowerCase()
      ),
    [videos, profile.handle]
  );

  const eligibleVideos = useMemo(
    () => myVideos.filter((v) => v.durationSec >= 60),
    [myVideos]
  );

  const shortVideosCount = myVideos.length - eligibleVideos.length;

  const realEligibleViews = eligibleVideos.reduce((s, v) => s + v.viewsCount, 0);
  const countedMonthlyViews = Math.max(profile.monthlyViewsCount, realEligibleViews);

  const criteriaMet =
    profile.is18Plus &&
    profile.followersCount >= followersTarget &&
    countedMonthlyViews >= viewsTarget;

  const followersPct = Math.min(
    100,
    Math.round((profile.followersCount / followersTarget) * 100)
  );
  const viewsPct = Math.min(
    100,
    Math.round((countedMonthlyViews / viewsTarget) * 100)
  );

  const [docType, setDocType] = useState<IdentityDocType>(
    profile.identityDocType ?? 'carte_identite'
  );
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(
    profile.identityPhotoDataUrl
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoPreview) {
      setErrorMsg(
        "Veuillez prendre ou importer une photo dans le cadre d'identité."
      );
      return;
    }
    setErrorMsg(null);
    onVerifyIdentity(docType, photoPreview);
  };

  const qualifiedTotalViews = useMemo(() => {
    if (eligibleVideos.length === 0) {
      return Math.round(countedMonthlyViews * 0.68);
    }
    const fromVideos = eligibleVideos.reduce(
      (sum, v) => sum + Math.round(v.viewsCount * 0.68),
      0
    );
    return Math.max(fromVideos, Math.round(countedMonthlyViews * 0.68));
  }, [eligibleVideos, countedMonthlyViews]);

  const rpmBaseEur = 0.85;
  const estimatedEur = Math.round((qualifiedTotalViews / 1000) * rpmBaseEur * 100) / 100;
  const estimatedLocalLabel = formatLocalAmount(estimatedEur, country);
  const ratePer1kLabel = formatLocalAmount(rpmBaseEur, country);

  const docLabel =
    DOC_OPTIONS.find((d) => d.id === (profile.identityDocType ?? docType))
      ?.label ?? "Carte d'identité";

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-white text-black pb-24 flex flex-col">
      <header className="bg-white pt-3 pb-2 px-4 border-b border-neutral-100 sticky top-0 z-20">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Retour"
            className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center text-black hover:bg-neutral-100 rounded-full transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-6 h-6" strokeWidth={2.2} />
          </button>

          <h1 className="font-display font-bold text-base sm:text-lg text-black text-center leading-snug text-balance">
            Programme de récompenses pour les créateurs
          </h1>

          <div className="w-10 shrink-0" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-xl w-full mx-auto flex-1 px-5 sm:px-6 pt-7 pb-6 flex flex-col justify-between gap-8">
        {/* ÉTAPE 1 : Critères d'éligibilité façon TikTok */}
        {!criteriaMet ? (
          <>
            <div className="space-y-8">
              <section className="space-y-3">
                <h2 className="font-display font-bold text-2xl sm:text-[26px] leading-tight text-black text-balance">
                  Obtiens des récompenses pour tes vidéos de plus de 1 minute
                </h2>
                <p className="text-sm leading-relaxed text-neutral-500">
                  Si tu aimes créer des vidéos originales de plus d&apos;une
                  minute, le Programme de récompenses pour les créateurs peut
                  t&apos;aider à augmenter tes revenus grâce aux vues qualifiées et au RPM.
                </p>
              </section>

              <section className="space-y-5">
                <h3 className="font-display font-bold text-base text-black">
                  Critères d&apos;éligibilité
                </h3>

                <ul className="space-y-5">
                  <li className="flex items-start gap-3.5">
                    <span className="w-6 h-6 mt-0.5 flex items-center justify-center text-black shrink-0">
                      <User className="w-5 h-5" strokeWidth={2} />
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-neutral-900 leading-snug">
                          Être âgé d&apos;au moins 18 ans
                        </span>
                        <span className="text-xs font-semibold text-emerald-600 shrink-0">
                          {profile.is18Plus ? 'Validé' : 'Requis'}
                        </span>
                      </div>
                    </div>
                  </li>

                  <li className="flex items-start gap-3.5">
                    <span className="w-6 h-6 mt-0.5 flex items-center justify-center text-black shrink-0">
                      <Users className="w-5 h-5" strokeWidth={2} />
                    </span>
                    <div className="flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-neutral-900 leading-snug">
                          Avoir au moins 10 000 abonnés
                        </span>
                        <span className="text-xs font-mono-num font-bold text-neutral-700 shrink-0">
                          {profile.followersCount.toLocaleString('fr-FR')} / 10 000
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-black transition-all"
                          style={{ width: `${followersPct}%` }}
                        />
                      </div>
                    </div>
                  </li>

                  <li className="flex items-start gap-3.5">
                    <span className="w-6 h-6 mt-0.5 flex items-center justify-center text-black shrink-0">
                      <Eye className="w-5 h-5" strokeWidth={2} />
                    </span>
                    <div className="flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-neutral-900 leading-snug">
                          Avoir au moins 100 000 vues sur des vidéos de plus de 1 minute
                          au cours des 30 derniers jours
                        </span>
                        <span className="text-xs font-mono-num font-bold text-neutral-700 shrink-0">
                          {countedMonthlyViews.toLocaleString('fr-FR')} / 100 000
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-black transition-all"
                          style={{ width: `${viewsPct}%` }}
                        />
                      </div>
                    </div>
                  </li>

                  <li className="flex items-start gap-3.5">
                    <span className="w-6 h-6 mt-0.5 flex items-center justify-center text-black shrink-0">
                      <ShieldCheck className="w-5 h-5" strokeWidth={2} />
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-neutral-900 leading-snug">
                          Compte en règle et contenu original (+1 min)
                        </span>
                        <span className="text-xs font-semibold text-emerald-600 shrink-0">
                          Validé
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 mt-1">
                        {eligibleVideos.length} vidéo(s) de plus de 1 min publiée(s)
                        {shortVideosCount > 0
                          ? ` · ${shortVideosCount} vidéo(s) de moins de 1 min (non éligibles aux récompenses)`
                          : ''}
                      </p>
                    </div>
                  </li>
                </ul>
              </section>
            </div>

            <div className="space-y-3 pt-4">
              <button
                type="button"
                onClick={onToggleNotify}
                className={`w-full h-13 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  profile.monetizationNotifyEnabled
                    ? 'bg-neutral-800 text-white'
                    : 'bg-black hover:bg-neutral-900 text-white'
                }`}
              >
                {profile.monetizationNotifyEnabled ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Notification activée</span>
                  </>
                ) : (
                  <span>Me prévenir dès que les critères sont atteints</span>
                )}
              </button>

              <button
                type="button"
                onClick={onSimulateCriteriaReached}
                className="w-full py-2 text-xs font-medium text-neutral-500 hover:text-black transition-colors cursor-pointer"
              >
                Tester l&apos;étape suivante (10 000 abonnés et 100 000 vues atteints)
              </button>
            </div>
          </>
        ) : !profile.identityVerified ? (
          /* ÉTAPE 2 : Vérification pièce d'identité */
          <form onSubmit={handleConfirmVerification} className="space-y-6">
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Critères remplis : 10 000 abonnés et 100 000 vues atteints.
                Ajoutez maintenant votre pièce d&apos;identité.
              </span>
            </div>

            <section className="space-y-2">
              <h2 className="font-display font-bold text-2xl leading-tight text-black">
                Vérifiez votre identité pour recevoir vos paiements par vues
              </h2>
              <p className="text-sm text-neutral-500 leading-relaxed">
                Prenez une photo claire dans le cadre ci-dessous (Carte
                d&apos;identité, Visa ou Passeport).
              </p>
            </section>

            <section className="space-y-2.5">
              <label className="block text-xs font-bold text-neutral-900">
                1. Choisissez votre document
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {DOC_OPTIONS.map((opt) => {
                  const isSelected = docType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDocType(opt.id)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-black bg-neutral-950 text-white'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-900 hover:bg-neutral-100'
                      }`}
                    >
                      {opt.id === 'carte_identite' ? (
                        <IdCard className="w-5 h-5 mb-2" />
                      ) : (
                        <FileBadge2 className="w-5 h-5 mb-2" />
                      )}
                      <div className="text-xs font-bold leading-tight">
                        {opt.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2.5">
              <label className="block text-xs font-bold text-neutral-900">
                2. Cadre photo ·{' '}
                {DOC_OPTIONS.find((d) => d.id === docType)?.label}
              </label>

              <div className="relative aspect-[16/10] w-full rounded-2xl border-2 border-dashed border-neutral-300 bg-neutral-50 overflow-hidden flex flex-col items-center justify-center p-4">
                <span className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-black rounded-tl-sm pointer-events-none" />
                <span className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-black rounded-tr-sm pointer-events-none" />
                <span className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-black rounded-bl-sm pointer-events-none" />
                <span className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-black rounded-br-sm pointer-events-none" />

                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Aperçu du document"
                    className="w-full h-full object-contain rounded-lg"
                  />
                ) : (
                  <div className="text-center space-y-2 max-w-xs">
                    <div className="w-12 h-12 rounded-full bg-white border border-neutral-200 flex items-center justify-center mx-auto">
                      <Camera className="w-6 h-6 text-black" />
                    </div>
                    <p className="text-xs font-semibold text-neutral-900">
                      Placez votre {DOC_OPTIONS.find((d) => d.id === docType)?.label} dans le cadre
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {DOC_OPTIONS.find((d) => d.id === docType)?.subtitle}
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="h-11 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                  <Camera className="w-4 h-4 text-[#FE2C55]" />
                  <span>Prendre une photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </label>

                <label className="h-11 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-black" />
                  <span>Importer une image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </label>
              </div>
            </section>

            {errorMsg && (
              <p className="text-xs font-semibold text-[#FE2C55]">{errorMsg}</p>
            )}

            <button
              type="submit"
              className="w-full h-13 rounded-xl bg-black hover:bg-neutral-900 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Valider et commencer à être payé par vues</span>
            </button>
          </form>
        ) : (
          /* ÉTAPE 3 : Tableau de bord TikTok Creator Rewards (RPM, Vues qualifiées, Vidéos +1 min) */
          <div className="space-y-5">
            <section className="rounded-2xl bg-neutral-950 text-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#25F4EE]">
                  <CheckCircle2 className="w-4 h-4" />
                  Identité vérifiée ({docLabel})
                </span>
                <span className="text-xs text-neutral-400">
                  {profile.identityVerifiedAt || 'Validé'}
                </span>
              </div>

              <div>
                <div className="text-xs text-neutral-400">
                  Solde disponible · Programme de récompenses
                </div>
                <div className="mt-1 font-display font-extrabold text-3xl font-mono-num">
                  {formatUsdAsLocal(creatorBalanceUsd, country.code)}{' '}
                  <span className="text-sm text-[#25F4EE] font-semibold">
                    ({formatUsdAmount(creatorBalanceUsd)})
                  </span>
                </div>
                <div className="text-xs text-neutral-400 mt-1">
                  Récompenses estimées sur 30 jours : {estimatedLocalLabel}
                  {creatorLedger && creatorLedger.videoRewardsUsd > 0
                    ? ` · Déjà crédité : ${formatUsdAmount(creatorLedger.videoRewardsUsd)}`
                    : ''}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-neutral-800 text-xs">
                <div>
                  <span className="text-neutral-400 block">
                    Vues qualifiées
                  </span>
                  <span className="font-mono-num font-bold text-sm text-white">
                    {qualifiedTotalViews.toLocaleString('fr-FR')}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400 block">
                    RPM moyen / 1k
                  </span>
                  <span className="font-mono-num font-bold text-sm text-[#25F4EE]">
                    {ratePer1kLabel}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400 block">
                    Vidéos +1 min
                  </span>
                  <span className="font-mono-num font-bold text-sm text-white">
                    {eligibleVideos.length}
                  </span>
                </div>
              </div>
            </section>

            {/* TikTok Eligible Videos (+1 min) Breakdown */}
            <section className="rounded-2xl border border-neutral-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-neutral-950 inline-flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#FE2C55]" />
                  <span>Vidéos éligibles (+1 min)</span>
                </h3>
                <span className="text-xs text-neutral-500 font-mono-num">
                  {eligibleVideos.length} / {myVideos.length} vidéos
                </span>
              </div>

              {eligibleVideos.length === 0 ? (
                <p className="text-xs text-neutral-500 py-2">
                  Publiez des vidéos d&apos;au moins 1 minute (≥ 60s) pour suivre leurs vues qualifiées (&gt;5s sur le fil Pour toi) et leur RPM ici.
                </p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {eligibleVideos.map((vid) => {
                    const qViews = Math.round(vid.viewsCount * 0.68);
                    const estUsd = Math.round((qViews / 1000) * 0.85 * 100) / 100;
                    return (
                      <div
                        key={vid.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-neutral-950 truncate flex items-center gap-1.5">
                            <Clapperboard className="w-3.5 h-3.5 text-[#FE2C55] shrink-0" />
                            <span className="truncate">
                              {vid.description || 'Vidéo +1 min'}
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-500 font-mono-num mt-0.5">
                            {qViews.toLocaleString('fr-FR')} vues qualifiées · RPM {ratePer1kLabel}
                          </div>
                        </div>
                        <div className="text-xs font-mono-num font-bold text-emerald-700 shrink-0">
                          +{formatUsdAsLocal(estUsd, country.code)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {profile.identityPhotoDataUrl && (
              <section className="rounded-2xl border border-neutral-200 p-4 flex items-center gap-4">
                <img
                  src={profile.identityPhotoDataUrl}
                  alt="Document d'identité vérifié"
                  className="w-20 h-14 object-cover rounded-xl border border-neutral-200 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-neutral-950">
                    {docLabel} validé
                  </div>
                  <div className="text-xs text-neutral-500 mt-0.5">
                    Votre compte est autorisé à retirer vos gains générés par
                    vos vues.
                  </div>
                </div>
              </section>
            )}

            <button
              type="button"
              onClick={onOpenWithdraw}
              className="w-full h-13 rounded-xl bg-[#FE2C55] hover:bg-[#e8244b] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FE2C55]/20 transition-colors cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              <span>Retirer mes gains</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
