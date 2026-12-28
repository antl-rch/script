import { useDirigeantCall } from '../../../hooks';
import type { DirigeantAssigne } from '../../../utils/types';
import './dirigeantCall.scss';

export function DirigeantCall({ fiche }: { fiche: DirigeantAssigne }) {
  const vm = useDirigeantCall(fiche);
  return (
    <main className="director-call">
      <section className="director-card">
        <small>{fiche.nom_campagne} · Dirigeant</small>
        <h1>{fiche.nom_complet}</h1>
        <strong>{fiche.telephone}</strong> · {vm.type}
        <p>CA cumulé {vm.total}</p>
        <p>{vm.comment.text}</p>
        <nav>
          {vm.comment.sources.map((href, i) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer">
              Source {i + 1}
            </a>
          ))}
        </nav>
        {vm.notice && <p role="status">{vm.notice}</p>}
        {vm.canLeave && (
          <button type="button" onClick={vm.leave}>
            Retour à l’accueil
          </button>
        )}
        {vm.ready && (
          <button type="button" onClick={vm.dial}>
            Appeler
          </button>
        )}
        {vm.inCall && (
          <button type="button" onClick={vm.hangup}>
            Raccrocher · {vm.callDurationFormatted}
          </button>
        )}
        {!fiche.lecture_seule && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void vm.save();
            }}
          >
            <label>
              Notes d’appel
              <textarea
                rows={4}
                value={vm.notes}
                onChange={(event) => vm.setNotes(event.target.value)}
              />
            </label>
            <label>
              Résultat
              <select
                required
                value={vm.status}
                onChange={(event) => vm.setStatus(event.target.value)}
              >
                <option value="">Choisir un résultat</option>
                {vm.outcomes.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {vm.schedule && (
              <>
                <label>
                  Date
                  <input
                    type="date"
                    min={vm.today}
                    required
                    value={vm.date}
                    onChange={(event) => vm.setDate(event.target.value)}
                  />
                </label>
                <label>
                  Heure de Paris
                  {vm.fixed ? (
                    <select
                      required
                      value={vm.time}
                      onChange={(event) => vm.setTime(event.target.value)}
                    >
                      <option value="">
                        {vm.date ? vm.slotHint : 'Choisir une date'}
                      </option>
                      {vm.slots.map((slot) => (
                        <option key={slot.value} value={slot.value}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="time"
                      required
                      value={vm.time}
                      onChange={(event) => vm.setTime(event.target.value)}
                    />
                  )}
                </label>
              </>
            )}
            {vm.lead && <p>Rendez-vous avec {fiche.nom_complet}</p>}
            {vm.error && <p role="alert">{vm.error}</p>}
            <button type="submit" disabled={!vm.qualify || vm.pending}>
              Enregistrer et continuer
            </button>
          </form>
        )}
      </section>
      <section>
        <h2>Entreprises ({vm.entreprises.length})</h2>
        {vm.entreprises.map((e) => (
          <article key={e.id_lien} className="director-card">
            {e.selected && <small>Entreprise retenue à l’injection</small>}
            <h3>
              {e.raison_sociale} · {e.ca}
            </h3>
            <p>
              {e.siren} · {e.code_postal_siege} {e.ville_siege}
            </p>
            <p>
              {e.libelle_naf} · {e.effectif_libelle}
            </p>
            {!e.active && <small>Entreprise ou mandat inactif</small>}
          </article>
        ))}
        <h2>Historique</h2>
        {vm.historique.map((h, i) => (
          <article className="director-card" key={i}>
            {h.date} · {h.statut_appel}
            <p>{h.notes}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
