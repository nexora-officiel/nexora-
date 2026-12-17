import React, { useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  Eye,
  FileBadge2,
  IdCard,
  ShieldCheck,
  Upload,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import { IdentityDocType, UserProfile } from '../types/nexora';
import {
  formatLocalAmount,
  formatUsdAmount,
  formatUsdAsLocal,
  getCountryByCode,
} from '../data/countriesAndPayments';

interface MonetizationViewProps {
  profile: UserProfile;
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
  const criteriaMet =
    profile.is18Plus &&
    profile.followersCount >= followersTarget &&
    profile.monthlyViewsCount >= viewsTarget;

  const followersPct = Math.min(
    100,
    Math.round((profile.followersCount / followersTarget) * 100)
  );
  const viewsPct = Math.min(
    100,
    Math.round((profile.monthlyViewsCount / viewsTarget) * 100)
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

  const estimatedEur = Math.round((profile.monthlyViewsCount / 1000) * 0.85);
  const estimatedLocalLabel = formatLocalAmount(estimatedEur, country);
  const ratePer1kLabel = formatLocalAmount(0.85, country);

  const docLabel =
    DOC_OPTIONS.find((d) => d.id === (profile.identityDocType ?? docType))
      ?.label ?? "Carte d'identité";

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-white text-black pb-24 flex flex-col">
      <header className="bg-white pt-3 pb-2 px-4 border-b border-neutral-100">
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
        {/* ÉTAPE 1 : Tant que 10 000 abonnés et 100 000 vues ne sont pas atteints -> afficher simplement les critères */}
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
                  t&apos;aider à augmenter tes revenus et à débloquer d&apos;autres
                  opportunités.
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
                          Validé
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
                          {profile.monthlyViewsCount.toLocaleString('fr-FR')} / 100 000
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
          /* ÉTAPE 2 : Dès que 10 000 abonnés et 100 000 vues sont remplis -> demande la photo d'identité */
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
          /* ÉTAPE 3 : Identité vérifiée -> Rémunération active par vues + Retirer mes gains */
          <div className="space-y-6">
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
                  Solde disponible · Paiements selon vos vues
                </div>
                <div className="mt-1 font-display font-extrabold text-3xl font-mono-num">
                  {formatUsdAsLocal(creatorBalanceUsd, country.code)}{' '}
                  <span className="text-sm text-[#25F4EE] font-semibold">
                    ({formatUsdAmount(creatorBalanceUsd)})
                  </span>
                </div>
                <div className="text-xs text-neutral-400 mt-1">
                  Revenus estimés ce mois : {estimatedLocalLabel}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-neutral-800 text-xs">
                <div>
                  <span className="text-neutral-400 block">
                    Vues comptabilisées
                  </span>
                  <span className="font-mono-num font-bold text-sm text-white">
                    {profile.monthlyViewsCount.toLocaleString('fr-FR')} vues
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400 block">
                    Taux par 1 000 vues
                  </span>
                  <span className="font-mono-num font-bold text-sm text-white">
                    {ratePer1kLabel}
                  </span>
                </div>
              </div>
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
