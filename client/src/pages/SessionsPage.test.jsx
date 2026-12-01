import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderAt } from '../test/renderWithRouter'
import SessionsPage from './SessionsPage'

const mocks = vi.hoisted(() => ({
  auth: { user: null },
  sessionsApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    join: vi.fn(),
    leave: vi.fn(),
  },
}))

vi.mock('../api/sessions', () => ({ sessionsApi: mocks.sessionsApi }))
vi.mock('../auth/useAuth', () => ({ useAuth: () => mocks.auth }))

const makeSession = (overrides = {}) => ({
  id: 'session-1',
  title: 'Biology review',
  description: 'Review cell structure.',
  scheduledAt: '2027-05-10T18:30:00.000Z',
  status: 'upcoming',
  createdBy: { id: 'owner-1', name: 'Owner' },
  participants: [{ id: 'owner-1', name: 'Owner' }],
  tasks: [],
  ...overrides,
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.auth.user = { id: 'owner-1', name: 'Owner' }
  mocks.sessionsApi.list.mockResolvedValue([])
  mocks.sessionsApi.create.mockResolvedValue(makeSession())
  mocks.sessionsApi.update.mockResolvedValue(makeSession())
  mocks.sessionsApi.remove.mockResolvedValue({ success: true })
  mocks.sessionsApi.join.mockResolvedValue(makeSession())
  mocks.sessionsApi.leave.mockResolvedValue(makeSession())
})

describe('SessionsPage', () => {
  it('shows loading, then an empty state when the API returns no sessions', async () => {
    let resolveList
    mocks.sessionsApi.list.mockReturnValue(
      new Promise((resolve) => {
        resolveList = resolve
      }),
    )

    renderAt(<SessionsPage />, '/sessions')

    expect(screen.getByText('Loading sessions…')).toBeInTheDocument()
    await act(async () => resolveList([]))
    expect(await screen.findByText('No sessions yet. Create the first one.')).toBeInTheDocument()
  })

  it('shows API failures without also claiming that the session list is empty', async () => {
    mocks.sessionsApi.list.mockRejectedValue(new Error('Cannot reach the server'))

    renderAt(<SessionsPage />, '/sessions')

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
    expect(screen.queryByText('No sessions yet. Create the first one.')).not.toBeInTheDocument()
  })

  it('validates the title and displays create failures', async () => {
    const user = userEvent.setup()
    renderAt(<SessionsPage />, '/sessions')

    await user.click(screen.getByRole('button', { name: 'New session' }))
    await user.type(screen.getByLabelText('Title'), 'A')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2027-05-10T18:30' },
    })
    await user.click(screen.getByRole('button', { name: 'Save session' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Title must be at least 2 characters',
    )
    expect(mocks.sessionsApi.create).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText('Title'))
    await user.type(screen.getByLabelText('Title'), 'Valid title')
    mocks.sessionsApi.create.mockRejectedValueOnce(new Error('Session could not be saved'))
    await user.click(screen.getByRole('button', { name: 'Save session' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Session could not be saved')
  })

  it('creates, reads, updates and deletes an owner session through the API client', async () => {
    const user = userEvent.setup()
    const created = makeSession({ id: 'created-1', title: 'Chemistry review' })
    const updated = makeSession({
      id: 'created-1',
      title: 'Updated chemistry review',
      status: 'active',
    })
    mocks.sessionsApi.create.mockResolvedValueOnce(created)
    mocks.sessionsApi.update.mockResolvedValueOnce(updated)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)

    renderAt(<SessionsPage />, '/sessions')

    await user.click(await screen.findByRole('button', { name: 'New session' }))
    await user.type(screen.getByLabelText('Title'), 'Chemistry review')
    await user.type(screen.getByLabelText('Description'), 'Review atoms.')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2027-05-10T18:30' },
    })
    await user.click(screen.getByRole('button', { name: 'Save session' }))

    expect(await screen.findByRole('heading', { name: 'Chemistry review' })).toBeInTheDocument()
    expect(mocks.sessionsApi.create).toHaveBeenCalledWith({
      title: 'Chemistry review',
      description: 'Review atoms.',
      scheduledAt: new Date('2027-05-10T18:30').toISOString(),
    })
    expect(screen.getByRole('link', { name: 'Open task board' })).toHaveAttribute(
      'href',
      '/sessions/created-1',
    )

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.clear(screen.getByLabelText('Title'))
    await user.type(screen.getByLabelText('Title'), 'Updated chemistry review')
    await user.selectOptions(screen.getByLabelText('Status'), 'active')
    await user.click(screen.getByRole('button', { name: 'Save session' }))

    await waitFor(() =>
      expect(mocks.sessionsApi.update).toHaveBeenCalledWith(
        'created-1',
        expect.objectContaining({ title: 'Updated chemistry review', status: 'active' }),
      ),
    )
    expect(
      await screen.findByRole('heading', { name: 'Updated chemistry review' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(mocks.sessionsApi.remove).toHaveBeenCalledWith('created-1'))
    expect(confirm).toHaveBeenCalled()
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Updated chemistry review' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('lets a non-owner join and leave, updates participant counts, and hides owner actions', async () => {
    const user = userEvent.setup()
    mocks.auth.user = { id: 'member-1', name: 'Member' }
    const session = makeSession({
      createdBy: { id: 'owner-2', name: 'Another owner' },
      participants: [{ id: 'owner-2', name: 'Another owner' }],
    })
    mocks.sessionsApi.list.mockResolvedValueOnce([session])
    mocks.sessionsApi.join.mockResolvedValueOnce(
      makeSession({
        createdBy: session.createdBy,
        participants: [...session.participants, { id: 'member-1', name: 'Member' }],
      }),
    )
    mocks.sessionsApi.leave.mockResolvedValueOnce(session)

    renderAt(<SessionsPage />, '/sessions')

    const join = await screen.findByRole('button', { name: 'Join' })
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    await user.click(join)

    const updatedHeading = await screen.findByRole('heading', { name: 'Biology review' })
    expect(updatedHeading.closest('li')).toHaveTextContent('2 joined')
    expect(mocks.sessionsApi.join).toHaveBeenCalledWith('session-1')
    await user.click(screen.getByRole('button', { name: 'Leave' }))

    expect(screen.getByRole('heading', { name: 'Biology review' }).closest('li')).toHaveTextContent(
      '1 joined',
    )
    expect(mocks.sessionsApi.leave).toHaveBeenCalledWith('session-1')
  })
})
