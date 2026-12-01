import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { render } from '@testing-library/react'
import SessionBoardPage from './SessionBoardPage'

const mocks = vi.hoisted(() => ({
  sessionsApi: { get: vi.fn() },
  tasksApi: { listForSession: vi.fn() },
  auth: { user: { id: 'owner-1' } },
}))

vi.mock('../api/sessions', () => ({ sessionsApi: mocks.sessionsApi }))
vi.mock('../api/tasks', () => ({ tasksApi: mocks.tasksApi }))
vi.mock('../auth/useAuth', () => ({ useAuth: () => mocks.auth }))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.sessionsApi.get.mockRejectedValue(new Error('Session not found'))
  mocks.tasksApi.listForSession.mockResolvedValue([])
})

describe('SessionBoardPage', () => {
  it('displays a missing-session error and a link back to sessions', async () => {
    render(
      <MemoryRouter initialEntries={['/sessions/missing-session']}>
        <Routes>
          <Route path="/sessions/:sessionId" element={<SessionBoardPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Session not found')
    expect(screen.getByRole('link', { name: '← Back to sessions' })).toHaveAttribute(
      'href',
      '/sessions',
    )
  })
})
