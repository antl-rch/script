import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDashboardRendezVousItems,
  buildDashboardPendingVenteItems,
  getErrorMessage,
  resolveAssignedProspectAction,
} from '../utils/scripts/index.ts';
import { userService } from '../API/services/index.ts';
import { useCampaign } from './useCampaign.ts';
import { useDashboardData } from './useDashboardData.ts';
import { useDialer } from './useDialer.ts';
import { useNavigation } from './useNavigation.ts';
import { useAudioCheck } from './useAudioCheck.ts';
import { useToast } from './useToast.ts';

const QUEUE_POLL_INTERVAL = 15_000;
const TEST_PROSPECT_URL = '/prospect/1?test=true';

interface NetworkConnection {
  effectiveType?: string;
  addEventListener?(event: string, listener: () => void): void;
  removeEventListener?(event: string, listener: () => void): void;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkConnection;
  mozConnection?: NetworkConnection;
  webkitConnection?: NetworkConnection;
}

function useRuntimeCampaignSynchronization(): void {
  const { currentCampagneId } = useDialer();
  const { loadCampaign, clearCampaign } = useCampaign();

  useEffect(() => {
    if (!currentCampagneId) {
      clearCampaign();
      return;
    }

    loadCampaign(currentCampagneId).catch((error: unknown) => {
      console.error('[DASHBOARD] Erreur synchronisation campagne runtime:', error);
    });
  }, [clearCampaign, currentCampagneId, loadCampaign]);
}

function useNetworkQualityWarning(): void {
  const { showToast } = useToast();
  const warningShown = useRef(false);

  useEffect(() => {
    const browserNavigator = navigator as NavigatorWithConnection;
    const connection = browserNavigator.connection
      ?? browserNavigator.mozConnection
      ?? browserNavigator.webkitConnection;
    if (!connection) return;

    const checkConnection = (): void => {
      const isWeakConnection = connection.effectiveType === 'slow-2g'
        || connection.effectiveType === '2g';

      if (isWeakConnection && !warningShown.current) {
        showToast('warning', 'Connexion internet faible — Qualité audio risque d\'être dégradée', 7000);
        warningShown.current = true;
      } else if (!isWeakConnection) {
        warningShown.current = false;
      }
    };

    checkConnection();
    connection.addEventListener?.('change', checkConnection);

    return () => {
      connection.removeEventListener?.('change', checkConnection);
    };
  }, [showToast]);
}

function useDashboardQueue(): void {
  const { navigateTo, searchParams } = useNavigation();
  const target = searchParams?.get('rappelDirigeant');
  const { showToast } = useToast();
  const {
    statut,
    prochainProspect,
    clearProchainProspect,
    call,
    requestNextProspect,
    isLoading,
  } = useDialer();

  useEffect(() => {
    if (!prochainProspect || prochainProspect.source_prospection === 'dirigeant') return;

    const {
      id_prospect,
      telephone,
      id_campagne_assignee,
      distribution_mode,
      id_rendez_vous_source,
    } = prochainProspect;

    const action = resolveAssignedProspectAction(
      id_prospect,
      distribution_mode,
      id_rendez_vous_source,
      id_campagne_assignee,
      prochainProspect.est_rappel_force === true,
    );

    clearProchainProspect();
    navigateTo(action.url);

    if (prochainProspect.dialer_blocked_reason) {
      showToast('warning', 'Fiche de rendez-vous ouverte — numérotation automatique bloquée pour ce numéro', 7000);
      return;
    }

    if (action.shouldStartCall) {
      void call(telephone, id_campagne_assignee ?? undefined, id_prospect);
    }
  }, [call, clearProchainProspect, navigateTo, prochainProspect, showToast]);

  useEffect(() => {
    if (prochainProspect || isLoading || statut === 'hors_ligne') return;
    if (target) {
      const reminder = Number(target);
      if (Number.isSafeInteger(reminder) && reminder !== 0) {
        void requestNextProspect({ reminder, showEmptyToast: true });
      }
      navigateTo('/', { replace: true });
      return;
    }
    if (statut !== 'disponible') {
      if (statut === 'pause_apres_appel') void requestNextProspect({resume:true});
      return;
    }

    void requestNextProspect({ showEmptyToast: false }).catch(() => {});
    const intervalId = window.setInterval(() => {
      void requestNextProspect({ showEmptyToast: false }).catch(() => {});
    }, QUEUE_POLL_INTERVAL);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isLoading, prochainProspect, requestNextProspect, statut, target, navigateTo]);
}

export function useDashboardPage() {
  useRuntimeCampaignSynchronization();
  useNetworkQualityWarning();
  useDashboardQueue();

  const { navigateTo } = useNavigation();
  const audioCheck = useAudioCheck();
  const { currentCampagneId, prochainProspect } = useDialer();
  const { currentCampaign } = useCampaign();
  const { showToast } = useToast();
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [isOpeningTestProspect, setIsOpeningTestProspect] = useState(false);
  const nextRendezVousRef = useRef<HTMLLIElement>(null);
  const {
    searchQuery,
    setSearchQuery,
    isSearching,
    searchError,
    rdvDuJour,
    rdvLoading,
    stats,
    statsLoading,
    pendingVentes,
    pendingVentesLoading,
    pendingVentesError,
    handleSearch,
  } = useDashboardData();

  const rendezVousItems = useMemo(
    () => buildDashboardRendezVousItems(rdvDuJour),
    [rdvDuJour],
  );
  const pendingVenteItems = useMemo(
    () => buildDashboardPendingVenteItems(pendingVentes),
    [pendingVentes],
  );
  const nextRendezVousId = rendezVousItems.find((item) => item.isNext)?.rendezVous.id_rendez_vous ?? null;

  useEffect(() => {
    if (!nextRendezVousId) return;
    nextRendezVousRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [nextRendezVousId]);

  const openCalendar = useCallback((): void => {
    setIsCalendarModalOpen(true);
  }, []);

  const closeCalendar = useCallback((): void => {
    setIsCalendarModalOpen(false);
  }, []);

  const openRendezVous = useCallback((url: string | null): void => {
    if (url) navigateTo(url);
  }, [navigateTo]);

  const openPendingVente = useCallback((url: string): void => {
    navigateTo(url);
  }, [navigateTo]);

  const openTestProspect = useCallback(async (): Promise<void> => {
    if (!currentCampagneId) {
      showToast('warning', 'Une campagne active est requise pour ouvrir la fiche de formation.');
      return;
    }

    setIsOpeningTestProspect(true);
    try {
      await userService.openTestSession(currentCampagneId);
      window.location.assign(TEST_PROSPECT_URL);
    } catch (error: unknown) {
      showToast(
        'error',
        getErrorMessage(error, 'Impossible d’ouvrir la fiche de test. Réessayez dans un instant.'),
        7000,
      );
      setIsOpeningTestProspect(false);
    }
  }, [currentCampagneId, showToast]);

  return {
    prochainProspect,
    searchQuery,
    setSearchQuery,
    isSearching,
    searchError,
    rendezVousItems,
    rdvLoading,
    stats,
    statsLoading,
    pendingVenteItems,
    pendingVentesLoading,
    pendingVentesError,
    isSalesCampaign: currentCampaign?.id_campagne === currentCampagneId
      && currentCampaign.type_campagne === 'vente',
    handleSearch,
    isCalendarModalOpen,
    openCalendar,
    closeCalendar,
    openRendezVous,
    openPendingVente,
    openTestProspect,
    ...audioCheck,
    nextRendezVousRef,
    isOpeningTestProspect,
    isTestProspectDisabled: !currentCampagneId || isOpeningTestProspect,
    testProspectTitle: currentCampagneId && !isOpeningTestProspect
      ? 'Ouvrir la fiche de formation dans votre campagne active'
      : isOpeningTestProspect
        ? 'Ouverture sécurisée de l’environnement de test'
        : 'Une campagne active est requise pour la formation',
  };
}
