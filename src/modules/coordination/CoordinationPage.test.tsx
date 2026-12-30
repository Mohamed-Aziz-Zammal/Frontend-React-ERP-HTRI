// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CoordinationPage } from './CoordinationPage'
import { PlanningPage } from '../planning/PlanningPage'

const booking = { id: 17, booking_reference: 'DEMO-AZIZ-B', dossier_reference: 'DEMO-AZIZ-D',
  customer: 'DEMO-AZIZ-Client', total: 6, scheduled: 0, remaining: 6, trips: [] }
const trip = { id: 10, container_number: 'DEMO-AZIZ-C1', customer_requested_at: '2027-02-03T08:00:00+01:00',
  booking_reference: booking.booking_reference, customer: booking.customer, status: 'PLANNED', bt_number: 'BT-2027-000010' }
const request = vi.fn<typeof fetch>()

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  request.mockReset()
  document.cookie = 'csrftoken=; Max-Age=0'
})

async function openBooking() {
  vi.stubGlobal('fetch', request)
  document.cookie = 'csrftoken=DEMO-AZIZ-token'
  request.mockResolvedValueOnce(Response.json({ count: 1, results: [booking] }))
    .mockResolvedValueOnce(Response.json(booking))
  render(<CoordinationPage />)
  fireEvent.click(await screen.findByText(booking.customer))
  await screen.findByText('Nouveau rendez-vous')
}

it('schedules a partial batch and corrects one appointment using the original time', async () => {
  await openBooking()
  request.mockResolvedValueOnce(Response.json({ ...booking, scheduled: 2, remaining: 4,
    trips: [trip, { ...trip, id: 11, container_number: 'DEMO-AZIZ-C2', bt_number: 'BT-2027-000011' }] }))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'DEMO-AZIZ-C1\nDEMO-AZIZ-C2' } })
  fireEvent.change(screen.getByLabelText(/Arrivée chez/), { target: { value: '2027-02-03T08:00' } })
  fireEvent.click(screen.getByText('Enregistrer et générer les voyages'))
  await screen.findByText(trip.bt_number)
  expect(screen.getByText('4')).toBeTruthy()
  const [url, opts] = request.mock.calls[2]
  expect(url).toBe('/api/v1/export-bookings/17/appointments/')
  expect(new Headers(opts?.headers).get('X-CSRFToken')).toBe('DEMO-AZIZ-token')
  expect(JSON.parse(String(opts?.body))).toEqual({
    container_numbers: ['DEMO-AZIZ-C1', 'DEMO-AZIZ-C2'], requested_at: '2027-02-03T08:00',
  })
  request.mockResolvedValueOnce(Response.json({ non_field_errors: ['Actualisez la fiche.'] }, { status: 400 }))
  fireEvent.click(screen.getAllByText('Modifier le rendez-vous')[0])
  fireEvent.change(screen.getByLabelText(/Arrivée chez/), { target: { value: '2027-02-03T11:00' } })
  fireEvent.click(screen.getByText('Enregistrer le rendez-vous'))
  await screen.findByText('Actualisez la fiche.')
  expect(JSON.parse(String(request.mock.calls[3][1]?.body)).original_at).toBe(trip.customer_requested_at)
  expect(screen.getByDisplayValue('DEMO-AZIZ-C1')).toBeTruthy()
})

it('shows the generated BT to the planner with the Tunis appointment', async () => {
  vi.stubGlobal('fetch', request)
  request.mockResolvedValueOnce(Response.json({ count: 1, results: [
    { ...trip, appointment: trip.customer_requested_at, flow: 'EXPORT' },
  ] }))
  render(<PlanningPage />)
  await screen.findByText(trip.bt_number)
  expect(request.mock.calls[0][0]).toBe('/api/v1/planning/candidates/?page=1&search=')
  expect(screen.getByText(/08:00/)).toBeTruthy()
  expect(screen.queryByText('Modifier le rendez-vous')).toBeNull()
})
