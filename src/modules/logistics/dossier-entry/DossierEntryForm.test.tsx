// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DossierEntryForm } from './DossierEntryForm'
import { fieldErrors } from './dossierEntry.errors'
import { onSessionRejection } from '../../../api/client'

const request = vi.fn<typeof fetch>()
const click = (label: string) => fireEvent.click(screen.getByText(label))
function fill(label: RegExp, value: string, index = 0) {
  fireEvent.change(screen.getAllByLabelText(label)[index], { target: { value } })
}
const transport = { flow: 'IMPORT', total_price: '750.125', contact_phone: '71000000',
  customer_location: 'DEMO-AZIZ-Tunis', vessel_at: '2027-01-12T10:00',
  shipping_line: 'DEMO-AZIZ-Line', empty_return_location: 'DEMO-AZIZ-Parc' }
const receipt = {
  customer: { name: 'DEMO-AZIZ-New' }, dossier: { id: 8, dossier_reference: 'DEMO-AZIZ-D',
    transport: { ...transport, expected_quantity: 1, next_step: 'PLANNING' } },
  booking: { booking_reference: 'DEMO-AZIZ-B' },
  booking_containers: [{ id: 4, container_number: 'DEMO-AZIZ-N' }],
}

function mount() {
  vi.stubGlobal('fetch', request)
  document.cookie = 'csrftoken=DEMO-AZIZ-token'
  const saved = vi.fn()
  render(<DossierEntryForm onSaved={saved} onCancel={vi.fn()} onRestart={vi.fn()} onBusy={vi.fn()} />)
  fill(/Référence dossier/, 'DEMO-AZIZ-D')
  fill(/Référence booking/, 'DEMO-AZIZ-B')
  click('Import')
  fill(/Prix total/, '750,125')
  fill(/Lieu de livraison/, transport.customer_location)
  fill(/Arrivée au port/, transport.vessel_at)
  fill(/Compagnie maritime/, transport.shipping_line)
  fill(/Lieu de restitution/, transport.empty_return_location)
  fill(/N° conteneur/, 'DEMO-AZIZ-N')
  return saved
}

function fresh() {
  const saved = mount()
  click('Nouveau client')
  fill(/Nom du client/, 'DEMO-AZIZ-New')
  fill(/Téléphone de contact/, transport.contact_phone)
  return saved
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  request.mockReset()
  document.cookie = 'csrftoken=; Max-Age=0'
})

it('sends one CSRF protected request and keeps a confirmed receipt until restart', async () => {
  let resolve!: (response: Response) => void
  request.mockReturnValue(new Promise(done => { resolve = done }))
  const saved = fresh()
  click('Enregistrer le dossier')
  expect(screen.getByText('Enregistrement en cours…').closest('fieldset')?.disabled).toBe(true)
  fireEvent.submit(document.querySelector('form')!)
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  const [url, options] = request.mock.calls[0]
  expect(url).toBe('/api/v1/dossiers/complete/')
  expect(options?.method).toBe('POST')
  expect(new Headers(options?.headers).get('X-CSRFToken')).toBe('DEMO-AZIZ-token')
  expect(JSON.parse(String(options?.body))).toEqual({
    customer: { name: 'DEMO-AZIZ-New', code: '', email: '', address: '', phone: '' },
    dossier_reference: 'DEMO-AZIZ-D', booking_reference: 'DEMO-AZIZ-B', transport,
    containers: [{ container: { container_number: 'DEMO-AZIZ-N', container_type: '' }, seal_number: '' }],
  })
  resolve(Response.json(receipt, { status: 201 }))
  await screen.findByText('Dossier enregistré avec succès')
  expect(saved).toHaveBeenCalledOnce()
  expect(screen.queryByText('Enregistrer le dossier')).toBeNull()
})

it('opens an export without numbers or stale import fields', async () => {
  request.mockImplementation(async (_, options) => {
    const body = JSON.parse(String(options?.body))
    return Response.json({ ...receipt, booking_containers: [],
      dossier: { ...receipt.dossier, transport: { ...body.transport, next_step: 'COORDINATION' } } }, { status: 201 })
  })
  fresh()
  click('Export')
  expect(screen.queryByLabelText(/N° conteneur/)).toBeNull()
  const carrier = screen.getByLabelText(/Compagnie maritime/) as HTMLInputElement
  expect(carrier.value).toBe('')
  expect(carrier.required).toBe(true)
  expect(Array.from(carrier.list!.options, row => row.value)).toEqual(['MSC', 'Hapag-Lloyd', 'Messina Line', 'Evergreen'])
  fill(/Compagnie maritime/, ' DEMO-AZIZ-Autre compagnie ')
  fill(/Consignes du client/, ' DEMO-AZIZ-Conteneurs propres pour produits alimentaires ')
  fill(/Nom du navire/, 'DEMO-AZIZ-Ship')
  fill(/Type de conteneur/, '40 HC')
  fill(/Nombre de conteneurs/, '0')
  click('Enregistrer le dossier')
  expect(screen.getByText(/entier supérieur/)).toBeTruthy()
  fill(/Nombre de conteneurs/, '6')
  click('Enregistrer le dossier')
  await screen.findByText(/Coordination avec Amia/)
  const body = JSON.parse(String(request.mock.calls[0][1]?.body))
  expect(body.containers).toEqual([])
  expect(body.transport.expected_quantity).toBe(6)
  expect(body.transport.shipping_line).toBe('DEMO-AZIZ-Autre compagnie')
  expect(body.transport.customer_instructions).toBe('DEMO-AZIZ-Conteneurs propres pour produits alimentaires')
  expect(screen.getByText(/DEMO-AZIZ-Autre compagnie/)).toBeTruthy()
  expect(screen.getByText(/DEMO-AZIZ-Conteneurs propres/)).toBeTruthy()
  expect(body.transport.empty_return_location).toBeUndefined()
})

it('keeps export instructions and carrier out of the import payload', async () => {
  request.mockResolvedValue(Response.json(receipt, { status: 201 }))
  fresh()
  click('Export')
  fill(/Compagnie maritime/, 'DEMO-AZIZ-Export')
  fill(/Consignes du client/, 'DEMO-AZIZ-Propre')
  click('Import')
  expect(screen.queryByLabelText(/Consignes du client/)).toBeNull()
  click('Enregistrer le dossier')
  await waitFor(() => expect(request).toHaveBeenCalledOnce())
  expect(JSON.parse(String(request.mock.calls[0][1]?.body)).transport).toEqual(transport)
})

it('chooses existing records across pages and sends mixed lines without editing the originals', async () => {
  request.mockImplementation(async url => {
    if (String(url).includes('complete/')) return Response.json({ 'containers.1': ['Erreur de ligne'] }, { status: 400 })
    const customer = String(url).includes('customers')
    const results = customer ? [{ id: 28, name: 'DEMO-AZIZ-C' }] : [{ id: 31, container_number: 'DEMO-AZIZ-X' }]
    return Response.json({ count: 26, results })
  })
  mount()
  fireEvent.click(await screen.findByText('Suivant'))
  fireEvent.click(await screen.findByText('DEMO-AZIZ-C'))
  fill(/Téléphone de contact/, transport.contact_phone)
  click('Ajouter un conteneur')
  fireEvent.click(screen.getAllByText('Conteneur existant')[1])
  fireEvent.click(await screen.findByText('DEMO-AZIZ-X'))
  fill(/N° de scellé/, 'DEMO-AZIZ-S', 1)
  click('Enregistrer le dossier')
  expect((await screen.findByText('Erreur de ligne')).closest('fieldset')?.textContent).toContain('Conteneur 2')
  expect(request.mock.calls[1][0]).toBe('/api/v1/customers/?page=2')
  const body = JSON.parse(String(request.mock.calls.at(-1)?.[1]?.body))
  expect(body.customer_id).toBe(28)
  expect(body.customer).toBeUndefined()
  expect(body.containers[1]).toEqual({ container_id: 31, seal_number: 'DEMO-AZIZ-S' })
})

it('rejects an unselected client and duplicate numbers before a write', async () => {
  request.mockImplementation(async () => Response.json({ count: 0, results: [] }))
  mount()
  await screen.findByText('Aucun client enregistré.')
  fill(/Téléphone de contact/, transport.contact_phone)
  click('Ajouter un conteneur')
  fill(/N° conteneur/, ' DEMO-AZIZ-N ', 1)
  click('Enregistrer le dossier')
  expect(screen.getByText('Sélectionnez un client.')).toBeTruthy()
  expect(screen.getByText(/figure déjà/)).toBeTruthy()
  expect(request).toHaveBeenCalledTimes(1)
})

it('maps DRF and Django field, row and general validation messages', () => {
  expect(fieldErrors({
    code: ['Code utilisé'], customer: { email: ['Invalide'] }, non_field_errors: ['Refus'],
    containers: [{ container: { container_number: ['Numéro invalide'] } }, { non_field_errors: ['Doublon'] }],
    'containers.2': ['Erreur'],
  })).toEqual({ 'customer.code': 'Code utilisé', 'customer.email': 'Invalide', form: 'Refus',
    'containers.0.container.container_number': 'Numéro invalide', 'containers.1': 'Doublon', 'containers.2': 'Erreur' })
})

it.each([
  [400, { dossier_reference: ['Référence déjà utilisée'] }, /Référence déjà utilisée/],
  [403, { code: 'permission_denied' }, /Accès refusé/],
  [403, { code: 'csrf_failed' }, /Vérification de sécurité/],
  [403, { code: 'session_expired' }, /Session expirée/],
  [404, {}, /Ressource introuvable/],
  [0, {}, /Enregistrement non confirmé/],
  [201, {}, /Enregistrement non confirmé/],
] as const)('keeps inputs and never replays an unsuccessful or ambiguous response %s %j', async (status, data, message) => {
  const rejected = vi.fn()
  const unsubscribe = onSessionRejection(rejected)
  try {
    request.mockImplementation(async () => {
      if (!status) throw new TypeError()
      return Response.json(data, { status })
    })
    const saved = fresh()
    click('Enregistrer le dossier')
    await screen.findByText(message)
    expect(screen.getByDisplayValue('DEMO-AZIZ-D')).toBeTruthy()
    expect(saved).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledOnce()
    expect(rejected).toHaveBeenCalledTimes('code' in data && data.code === 'session_expired' ? 1 : 0)
  } finally { unsubscribe() }
})


it('requires confirmation before a manual retry after an unknown outcome', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  try {
    request.mockRejectedValueOnce(new TypeError()).mockResolvedValueOnce(Response.json(receipt, { status: 201 }))
    fresh()
    click('Enregistrer le dossier')
    await screen.findByText(/Enregistrement non confirmé/)
    click('Enregistrer le dossier')
    expect(confirm).toHaveBeenCalledOnce()
    expect(request).toHaveBeenCalledOnce()
    confirm.mockReturnValue(true)
    click('Enregistrer le dossier')
    await screen.findByText('Dossier enregistré avec succès')
    expect(request).toHaveBeenCalledTimes(2)
  } finally { confirm.mockRestore() }
})

it('retries a failed list and searches across all customer pages', async () => {
  request.mockRejectedValueOnce(new TypeError()).mockResolvedValueOnce(
    Response.json({ count: 26, results: [{ id: 7, name: 'DEMO-AZIZ-A' }] })).mockResolvedValueOnce(
    Response.json({ count: 0, results: [] }))
  mount()
  fireEvent.click(await screen.findByText('Réessayer'))
  await screen.findByText('DEMO-AZIZ-A')
  fill(/Rechercher un client/, 'DEMO-AZIZ-B')
  expect(await screen.findByText('Aucun client trouvé.')).toBeTruthy()
  expect(request.mock.calls.at(-1)?.[0]).toBe('/api/v1/customers/?page=1&search=DEMO-AZIZ-B')
  expect(request).toHaveBeenCalledTimes(3)
})

it('searches containers globally from the entry form and submits only the selected id and seal', async () => {
  request.mockImplementation(async url => {
    if (String(url).includes('complete/')) return Response.json(receipt, { status: 201 })
    if (String(url).includes('search=')) return Response.json({ count: 1, results: [
      { id: 42, container_number: 'DEMO-AZIZ-Z', container_type: '40 HC' },
    ] })
    return Response.json({ count: 26, results: [{ id: 9, container_number: 'DEMO-AZIZ-A' }] })
  })
  fresh()
  click('Conteneur existant')
  fireEvent.click(await screen.findByText('Suivant'))
  await screen.findByText('Page 2 sur 2')
  fill(/Rechercher un conteneur/, 'SC')
  fill(/Rechercher un conteneur/, ' SC & # ')
  expect(screen.queryByText('DEMO-AZIZ-A')).toBeNull()
  fireEvent.click(await screen.findByText('DEMO-AZIZ-Z'))
  expect(request.mock.calls.at(-1)?.[0]).toBe('/api/v1/containers/?page=1&search=SC+%26+%23')
  fill(/N° de scellé/, 'DEMO-AZIZ-S')
  click('Enregistrer le dossier')
  await screen.findByText('Dossier enregistré avec succès')
  expect(JSON.parse(String(request.mock.calls.at(-1)?.[1]?.body)).containers)
    .toEqual([{ container_id: 42, seal_number: 'DEMO-AZIZ-S' }])
})
