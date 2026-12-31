import type { TransportDetails } from './dossierEntry.types'

const tunis = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Tunis' })

export function TransportSummary({ details }: { details: TransportDetails }) {
  const date = tunis.format(new Date(details.vessel_at))
  return <section className="transport-summary">
    <h3>{details.flow === 'EXPORT' ? 'Export' : 'Import'} · {details.expected_quantity} conteneur(s)</h3>
    {details.total_price && <p>Prix total du dossier : <b>{details.total_price} TND</b></p>}
    {details.contact_phone && <p>Téléphone de contact : {details.contact_phone}</p>}
    {details.flow === 'EXPORT' ? <>
      <p>Lieu d’empotage : {details.customer_location}</p>
      <p>Compagnie maritime : {details.shipping_line || 'Non renseignée'}</p>
      {details.customer_instructions && <p className="export-note"><b>Consignes du client</b>{' '}{details.customer_instructions}</p>}
      <p>Navire : {details.vessel_name} · {date} · Type : {details.container_type}</p>
    </> : <>
      <p>Lieu de livraison : {details.customer_location}</p>
      <p>Arrivée au port : {date} · {details.shipping_line}</p>
      <p>Retour du vide : {details.empty_return_location}</p>
    </>}
  </section>
}
