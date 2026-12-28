import './rendezVousDetailsModal.scss';
import { FaTimes, FaCalendarAlt, FaClock, FaUser, FaPhone, FaEdit, FaTrash } from 'react-icons/fa';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { RendezVous } from '../../../utils/types/index.ts';
import { buildDashboardRappelUrl, formatProspectName, formatHeure, checkIsCommande, checkIsRelanceVente, checkIsRendezVousPris, checkIsRelance } from '../../../utils/scripts/index.ts';
import { Button } from '../button/index.ts';
import { useNavigation } from '../../../hooks/index.ts';
import { RENDEZ_VOUS_KIND_COLORS } from '../../../utils/constants/index.ts';

interface RendezVousDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  rendezVous: RendezVous | null;
  onEdit: () => void;
  onDelete: () => void;
  showMonterFiche?: boolean;
  isReadOnly?: boolean;
}

const STATUT_LABELS: Record<string, string> = {
  planifie: 'Rappel',
  effectue: 'Effectué',
  reporte: 'Reporté',
  annule: 'Annulé',
};

const STATUT_COLORS: Record<string, string> = {
  planifie: '#3b82f6',
  effectue: '#3b82f6',
  reporte: '#3b82f6',
  annule: '#6b7280',
  non_honore: '#6b7280',
};

export default function RendezVousDetailsModal({
  isOpen,
  onClose,
  rendezVous,
  onEdit,
  onDelete,
  showMonterFiche = false,
  isReadOnly = false,
}: RendezVousDetailsModalProps) {
  const { navigateTo } = useNavigation();

  if (!isOpen || !rendezVous) return null;

  const url = buildDashboardRappelUrl(rendezVous);
  const prospect = rendezVous.prospect;

  const handleMonterFiche = () => {
    if (url) {
      onClose();
      navigateTo(url);
    }
  };
  const isRelanceVente = checkIsRelanceVente(rendezVous.motif, rendezVous.appelsSource);
  const actionsLocked = isReadOnly || rendezVous.is_rappel_force === true || isRelanceVente;
  const isCommande = !isRelanceVente && checkIsCommande(rendezVous.motif, rendezVous.appelsSource);
  const isRendezVousPris = !isRelanceVente && !isCommande && checkIsRendezVousPris(rendezVous.motif, rendezVous.appelsSource);
  const isRelance = !isRelanceVente && !isCommande && !isRendezVousPris && checkIsRelance(rendezVous.motif, rendezVous.appelsSource);

  const statut = rendezVous.statut;
  let statutLabel = STATUT_LABELS[statut] ?? statut;
  let statutColor = STATUT_COLORS[statut] ?? '#6b7280';

  if (rendezVous.is_rappel_force) {
    statutLabel = 'Rappel forcé';
    statutColor = RENDEZ_VOUS_KIND_COLORS.rappelForce;
  } else if (isRelanceVente) {
    statutLabel = 'Relance';
    statutColor = RENDEZ_VOUS_KIND_COLORS.relanceVente;
  } else if (isCommande) {
    statutLabel = 'Commande à établir';
    statutColor = RENDEZ_VOUS_KIND_COLORS.commande;
  } else if (isRendezVousPris) {
    statutLabel = 'Rendez-vous pris';
    statutColor = RENDEZ_VOUS_KIND_COLORS.rendezVousPris;
  } else if (isRelance) {
    statutLabel = 'Relance';
    statutColor = RENDEZ_VOUS_KIND_COLORS.relance;
  }

  const textColor = isRendezVousPris ? '#0f172a' : 'white';

  const rdvDate = parseISO(rendezVous.date_rdv);
  const formattedDate = format(rdvDate, 'EEEE d MMMM yyyy', { locale: fr });
  const formattedTime = formatHeure(rendezVous.heure_rdv);
  const noteToDisplay = rendezVous.is_rappel_force
    ? rendezVous.notes
    : rendezVous.derniere_note_closing || rendezVous.notes;

  return (
    <div className="rdv-details-modal-overlay" onClick={onClose}>
      <div className="rdv-details-modal" onClick={(e) => e.stopPropagation()}>
        <div className="rdv-details-modal__header">
          <div className="rdv-details-modal__header-left">
            <h2>Détails du rendez-vous</h2>
            {showMonterFiche && url && (
              <Button
                variant="primary"
                size="small"
                onClick={handleMonterFiche}
                className="rdv-details-modal__monter-btn"
              >
                Monter la fiche
              </Button>
            )}
          </div>
          <button className="rdv-details-modal__close" onClick={onClose}>
            <FaTimes />
          </button>
        </div>

        <div className="rdv-details-modal__content">
          {/* Statut badge */}
          <div className="rdv-details-modal__statut-badge" style={{ backgroundColor: statutColor, color: textColor }}>
            {statutLabel}
          </div>

          {/* Date et heure */}
          <div className="rdv-details-modal__section">
            <h3 className="rdv-details-modal__section-title">
              <FaCalendarAlt /> Date et heure
            </h3>
            <div className="rdv-details-modal__datetime">
              <div className="rdv-details-modal__date-item">
                <FaClock className="rdv-details-modal__icon" />
                <span className="rdv-details-modal__date-value">
                  {formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1)}
                </span>
              </div>
              <div className="rdv-details-modal__date-item">
                <FaClock className="rdv-details-modal__icon" />
                <span className="rdv-details-modal__time-value">{formattedTime}</span>
              </div>
            </div>
          </div>

          {/* Prospect */}
          {rendezVous.id_dirigeant && <div className="rdv-details-modal__prospect-card">
            <strong>{rendezVous.interlocuteur_nom}</strong> {rendezVous.telephone_contact_snapshot}
          </div>}
          {prospect && (
            <div className="rdv-details-modal__section">
              <h3 className="rdv-details-modal__section-title">
                <FaUser /> Prospect
              </h3>
              <div className="rdv-details-modal__prospect-card">
                <div className="rdv-details-modal__prospect-name">
                  {formatProspectName(prospect)}
                </div>
                {prospect.telephone && (
                  <div className="rdv-details-modal__prospect-phone">
                    <FaPhone className="rdv-details-modal__phone-icon" />
                    <span className="rdv-details-modal__phone-number">{prospect.telephone}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Motif */}
          {rendezVous.motif && (
            <div className="rdv-details-modal__section">
              <h3 className="rdv-details-modal__section-title">Motif du rappel</h3>
              <p className="rdv-details-modal__text">{rendezVous.motif}</p>
            </div>
          )}

          {/* Notes */}
          {noteToDisplay && (
            <div className="rdv-details-modal__section">
              <h3 className="rdv-details-modal__section-title">{rendezVous.is_rappel_force ? 'Message du superviseur' : 'Notes'}</h3>
              <p className="rdv-details-modal__text rdv-details-modal__notes">{noteToDisplay}</p>
            </div>
          )}
        </div>

        {actionsLocked ? (
          <div className="rdv-details-modal__actions">
            <p className="rdv-details-modal__locked-note">
              Ce rendez-vous est automatique et ne peut pas être déplacé depuis le calendrier.
            </p>
          </div>
        ) : (
          <div className="rdv-details-modal__actions">
            <Button variant="danger" onClick={onDelete}>
              <FaTrash /> Supprimer
            </Button>
            <Button variant="secondary" onClick={onEdit}>
              <FaEdit /> Modifier
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
