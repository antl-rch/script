import { useEffect, useRef, useState } from 'react';
import { useCampaign } from './useCampaign';
import { appelService, leadService } from '../API/services';
import type { DirigeantAssigne, StatutAppel } from '../utils/types';
import {
  parseDirigeantNotes,
  getLeadBookingTimeSlots,
  filterAvailableLeadB2BTimeSlots,
  hasFixedLeadBookingTimes,
  getTodayInputDateString,
} from '../utils/scripts';
import { useDialer } from './useDialer';

const outcomes = [
  ['abouti', 'Échange terminé'],
  ['repondeur', 'Répondeur'],
  ['non_abouti', 'Non abouti'],
  ['rdv_pris', 'Programmer un rappel'],
  ['rendez_vous_pris', 'Rendez-vous avec le dirigeant'],
  ['pas_attribue', 'Numéro non attribué'],
  ['refus_definitif', 'Refus définitif'],
  ['optout', 'Ne plus contacter'],
] as const;
function readDraft(key: string) {
  try {
    const draft: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (!draft || typeof draft !== 'object') return;
    const value = (field: string) => {
      const fieldValue: unknown = Reflect.get(draft, field);
      return typeof fieldValue === 'string' ? fieldValue : '';
    };
    return {
      status: outcomes.find(([code]) => code === value('status'))?.[0],
      notes: value('notes'),
      date: value('date'),
      time: value('time'),
    };
  } catch {
    return;
  }
}

const money = (value: string | null) =>
  value === null
    ? 'CA inconnu'
    : new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0,
      }).format(Number(value));
export function useDirigeantCall(fiche: DirigeantAssigne) {
  const {
    call,
    hangup,
    currentAppelId,
    statut,
    changerStatut,
    clearProchainProspect,
    callDurationFormatted,
  } = useDialer();
  const started = useRef(false);
  const draftKey = `qualification-dirigeant-${fiche.id_prospection_dirigeant}-${currentAppelId}`;
  const [draft] = useState(() =>
    fiche.id_appel_a_qualifier ? readDraft(draftKey) : undefined,
  );
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [status, setStatus] = useState<StatutAppel | ''>(draft?.status ?? '');
  const [date, setDate] = useState(draft?.date ?? '');
  const [time, setTime] = useState(draft?.time ?? '');
  useEffect(() => {
    if (!currentAppelId) return;
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ notes, status, date, time }),
      );
    } catch {
      /* La qualification reste possible sans stockage navigateur. */
    }
  }, [currentAppelId, draftKey, notes, status, date, time]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const ready =
    statut === 'disponible' && !currentAppelId && !fiche.lecture_seule;
  const manual = Boolean(fiche.est_rappel_force || fiche.priorite_source);
  const canLeave = manual && !currentAppelId && statut !== 'disponible';
  const notice = fiche.lecture_seule
    ? 'Rappel à venir. Vous pourrez appeler à l’heure prévue.'
    : manual && !currentAppelId && !ready
      ? 'Passez en disponible pour appeler.'
      : null;
  const dial = () => call(fiche.telephone, fiche.id_campagne_assignee);
  useEffect(() => {
    if (
      !started.current &&
      ready &&
      !fiche.priorite_source &&
      !fiche.est_rappel_force
    ) {
      started.current = true;
      void call(fiche.telephone, fiche.id_campagne_assignee);
    }
  }, [call, fiche, ready]);
  const lead = status === 'rendez_vous_pris';
  const schedule = lead || status === 'rdv_pris';
  const { currentCampaign } = useCampaign();
  const fixed = lead && hasFixedLeadBookingTimes(currentCampaign);
  const [availability, setAvailability] = useState<{
    date: string;
    blocked: string[];
    failed?: boolean;
  }>();
  useEffect(() => {
    if (!fixed || !date) return;
    let current = true;
    void leadService
      .getUnavailableTimeSlots(fiche.id_campagne_assignee, date)
      .then((blocked) => {
        if (current) setAvailability({ date, blocked });
      })
      .catch(() => {
        if (current) setAvailability({ date, blocked: [], failed: true });
      });
    return () => {
      current = false;
    };
  }, [fixed, date, fiche.id_campagne_assignee]);
  const slots =
    availability?.date === date && !availability.failed
      ? filterAvailableLeadB2BTimeSlots(
          getLeadBookingTimeSlots(currentCampaign, date),
          availability.blocked,
        )
      : [];
  const slotHint =
    availability?.date !== date
      ? 'Chargement…'
      : availability.failed
        ? 'Disponibilités indisponibles'
        : slots.length
          ? 'Choisir une heure'
          : 'Aucun créneau ce jour';
  const qualify = statut === 'pause_apres_appel' && !!currentAppelId;
  async function save() {
    if (
      !currentAppelId ||
      !qualify ||
      !status ||
      pending ||
      (fixed && !slots.some((slot) => slot.value === time))
    )
      return;
    setPending(true);
    setError('');
    try {
      await appelService.terminerAppel(currentAppelId, {
        statut_appel: status,
        notes,
        abouti: [
          'abouti',
          'rdv_pris',
          'rendez_vous_pris',
          'refus_definitif',
          'optout',
        ].includes(status),
        rendez_vous: schedule
          ? {
              date_rdv: date,
              heure_rdv: time,
            }
          : undefined,
      });
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        /* Stockage désactivé. */
      }
      clearProchainProspect();
      await changerStatut('disponible');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible');
    } finally {
      setPending(false);
    }
  }
  return {
    notes,
    setNotes,
    status,
    setStatus: (value: string) => {
      setTime('');
      setStatus(outcomes.find(([key]) => key === value)?.[0] ?? '');
    },
    date,
    setDate: (v: string) => {
      setTime('');
      setDate(v);
    },
    time,
    setTime,
    fixed,
    slots,
    slotHint,
    today: getTodayInputDateString(),
    pending,
    error,
    ready,
    notice,
    canLeave: canLeave || Boolean(fiche.lecture_seule),
    leave: clearProchainProspect,
    dial,
    hangup,
    lead,
    schedule,
    qualify,
    save,
    outcomes:
      fiche.type_campagne === 'lead_b2b'
        ? outcomes
        : outcomes.filter(([value]) => value !== 'rendez_vous_pris'),
    inCall: !!currentAppelId && !qualify,
    callDurationFormatted,
    comment: parseDirigeantNotes(fiche.notes),
    total: money(fiche.ca_cumule_entreprises),
    type:
      fiche.source_telephone === 'mobile_direct'
        ? 'Mobile direct'
        : 'Standard de ' +
          (fiche.entreprises[0]?.raison_sociale || fiche.entreprises[0]?.siren),
    entreprises: fiche.entreprises.map((e) => ({
      ...e,
      ca: money(e.ca_dernier),
      selected: e.id_lien === fiche.id_lien,
    })),
    historique: fiche.historique.map((h) => ({
      ...h,
      date: new Date(h.date_heure_appel).toLocaleString('fr-FR'),
    })),
  };
}
