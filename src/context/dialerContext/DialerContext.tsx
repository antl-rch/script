import { createContext } from 'react';
import type { StatutDialer, RaisonPause, FicheAssignee, OrigineAppel, TelephonyProvider } from '../../utils/types';

export interface IncomingCall {
  from: string;
  displayName: string;
}

export interface DialerContextType {
  statut: StatutDialer;
  raisonPause: RaisonPause | null;
  depuisLe: Date;
  isLoading: boolean;
  telephonyProvider: TelephonyProvider;
  telephonyConfigured: boolean;
  sipConnected: boolean;
  canSendDigits: boolean;
  callDuration: number;
  callDurationFormatted: string;
  incomingCall: IncomingCall | null;
  prochainProspect: (FicheAssignee) | null;
  currentCampagneId: number | null;
  currentAppelId: number | null;
  currentAppelProspectId: number | null;
  currentIdProspection: number | null;
  currentOrigineAppel: OrigineAppel | null;
  currentRendezVousSourceId: number | null;
  lastSentDigits: string;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
  changerStatut: (statut: StatutDialer, raison?: RaisonPause) => Promise<void>;
  requestNextProspect: (options?: { showEmptyToast?: boolean; reminder?: number; resume?: boolean }) => Promise<boolean>;
  clearProchainProspect: () => void;
  call: (phoneNumber: string, campagneId?: number, prospectId?: number) => Promise<void>;
  sendDigits: (digits: string) => boolean;
  hangup: () => void;
  answer: () => void;
  reject: () => void;
  openProspectManual: (prospectId: number, origin: 'manuel' | 'rappel', prospectPhone?: string, rendezVousSourceId?: number) => Promise<void>;
  callFromManual: (phoneNumber: string, prospectId: number, campagneId?: number, rendezVousSourceId?: number) => Promise<void>;
}

export const DialerContext = createContext<DialerContextType | undefined>(undefined);
