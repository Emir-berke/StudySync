import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  mockSessions: {},
}))

vi.mock('./client', () => ({ request: mocks.request }))
vi.mock('./mock', () => ({ mockSessions: mocks.mockSessions }))

import { request } from './client'
import { mockSessions } from './mock'
import { sessionsApi } from './sessions'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('real session API contract', () => {
  it('uses the real API when session mocks are disabled', async () => {
    expect(sessionsApi).not.toBe(mockSessions)

    const session = { id: 'session-1', title: 'Biology review' }
    request.mockResolvedValueOnce({ success: true, sessions: [session] })
    expect(await sessionsApi.list()).toEqual([session])
    expect(request).toHaveBeenLastCalledWith('/sessions')

    request.mockResolvedValueOnce({ success: true, session })
    expect(await sessionsApi.get('session-1')).toBe(session)
    expect(request).toHaveBeenLastCalledWith('/sessions/session-1')

    request.mockResolvedValueOnce({ success: true, session })
    await sessionsApi.create({ title: 'Biology review' })
    expect(request).toHaveBeenLastCalledWith('/sessions', {
      method: 'POST',
      body: { title: 'Biology review' },
    })

    request.mockResolvedValueOnce({ success: true, session })
    await sessionsApi.update('session-1', { title: 'Updated review' })
    expect(request).toHaveBeenLastCalledWith('/sessions/session-1', {
      method: 'PATCH',
      body: { title: 'Updated review' },
    })

    request.mockResolvedValueOnce({ success: true, message: 'Session deleted' })
    await sessionsApi.remove('session-1')
    expect(request).toHaveBeenLastCalledWith('/sessions/session-1', {
      method: 'DELETE',
    })

    request.mockResolvedValueOnce({ success: true, session })
    await sessionsApi.join('session-1')
    expect(request).toHaveBeenLastCalledWith('/sessions/session-1/join', {
      method: 'POST',
    })

    request.mockResolvedValueOnce({ success: true, session })
    await sessionsApi.leave('session-1')
    expect(request).toHaveBeenLastCalledWith('/sessions/session-1/leave', {
      method: 'POST',
    })
  })
})
