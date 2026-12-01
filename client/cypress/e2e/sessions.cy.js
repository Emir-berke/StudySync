const password = 'E2ePassword123!'
const ownerEmail = 'scrum12-owner@example.test'
const memberEmail = 'scrum12-member@example.test'

function login(email) {
  cy.visit('/login')
  cy.get('#email').type(email)
  cy.get('#password').type(password, { log: false })
  cy.contains('button', 'Sign In').click()
  cy.location('pathname').should('eq', '/sessions')
}

describe('SCRUM-12 real Session API', () => {
  beforeEach(() => {
    cy.clearLocalStorage()
    cy.task('seedSessionUsers')
  })

  it('creates, reads, updates, joins, leaves and deletes a persistent session', () => {
    const title = `SCRUM-12 E2E ${Date.now()}`
    const updatedTitle = `${title} updated`
    const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16)
    let sessionId

    cy.intercept('GET', '/api/sessions').as('listSessions')
    cy.intercept('POST', '/api/sessions').as('createSession')
    cy.intercept('GET', '/api/public/sessions').as('publicSessions')
    cy.intercept('PATCH', '/api/sessions/*').as('updateSession')
    cy.intercept('DELETE', '/api/sessions/*').as('deleteSession')
    cy.intercept('POST', '/api/sessions/*/join').as('joinSession')
    cy.intercept('POST', '/api/sessions/*/leave').as('leaveSession')

    login(ownerEmail)
    cy.wait('@listSessions')
    cy.contains('button', 'New session').click()
    cy.get('#title').type(title)
    cy.get('#description').type('Disposable test session for the SCRUM-12 E2E run.')
    cy.get('#scheduledAt').type(scheduledAt)
    cy.contains('button', 'Save session').click()

    cy.wait('@createSession').then(({ response }) => {
      expect(response.statusCode).to.eq(201)
      expect(response.body.session.title).to.eq(title)
    })
    cy.contains('li.card', title)
      .should('contain', '1 joined')
      .within(() => {
        cy.contains('button', 'Edit').should('be.visible')
        cy.contains('button', 'Delete').should('be.visible')
      })
    cy.contains('li.card', title)
      .find('a')
      .invoke('attr', 'href')
      .then((href) => {
        sessionId = href.split('/').pop()
        expect(sessionId).to.match(/^[a-f\d]{24}$/i)
      })

    cy.visit('/')
    cy.wait('@publicSessions').its('response.statusCode').should('eq', 200)
    cy.contains('h3', title).should('be.visible')
    cy.get('body').should('not.contain', ownerEmail)
    cy.screenshot('scrum-12-public-session')

    cy.visit('/sessions')
    cy.wait('@listSessions')
    cy.reload()
    cy.wait('@listSessions')
    cy.contains('li.card', title).should('be.visible')
    cy.screenshot('scrum-12-session-persisted-after-refresh')

    cy.contains('li.card', title).within(() => cy.contains('button', 'Edit').click())
    cy.get('#title').clear().type(updatedTitle)
    cy.get('#status').select('active')
    cy.contains('button', 'Save session').click()
    cy.wait('@updateSession').then(({ response }) => {
      expect(response.statusCode).to.eq(200)
      expect(response.body.session.title).to.eq(updatedTitle)
      expect(response.body.session.status).to.eq('active')
    })
    cy.contains('li.card', updatedTitle).should('contain', 'active')
    cy.reload()
    cy.wait('@listSessions')
    cy.contains('li.card', updatedTitle).should('contain', 'active')
    cy.screenshot('scrum-12-session-update-persisted')

    cy.contains('li.card', updatedTitle).within(() => {
      cy.contains('a', 'Open task board').click()
    })
    cy.location('pathname').should((pathname) => {
      expect(pathname).to.eq(`/sessions/${sessionId}`)
    })
    cy.contains('h1', updatedTitle).should('be.visible')
    cy.contains('h2', 'To Do').should('be.visible')
    cy.screenshot('scrum-12-session-task-board')
    cy.contains('a', '← Back to sessions').click()

    cy.contains('button', 'Sign Out').click()
    login(memberEmail)
    cy.wait('@listSessions')
    cy.contains('li.card', updatedTitle).within(() => {
      cy.contains('button', 'Edit').should('not.exist')
      cy.contains('button', 'Delete').should('not.exist')
      cy.contains('button', 'Join').click()
    })
    cy.wait('@joinSession').its('response.statusCode').should('eq', 200)
    cy.contains('li.card', updatedTitle).should('contain', '2 joined')

    cy.window().then((win) => {
      const token = win.localStorage.getItem('studysync_token')
      return cy.request({
        method: 'PATCH',
        url: `/api/sessions/${sessionId}`,
        headers: { Authorization: `Bearer ${token}` },
        body: { title: 'Forbidden change' },
        failOnStatusCode: false,
      })
    }).its('status').should('eq', 403)

    cy.contains('li.card', updatedTitle).within(() => {
      cy.contains('a', 'Open task board').click()
    })
    cy.contains('Only the session owner can add or change tasks.').should('be.visible')
    cy.screenshot('scrum-12-non-owner-task-board')
    cy.contains('a', '← Back to sessions').click()

    cy.reload()
    cy.wait('@listSessions')
    cy.contains('li.card', updatedTitle).should('contain', '2 joined')
    cy.contains('li.card', updatedTitle).within(() => cy.contains('button', 'Leave').click())
    cy.wait('@leaveSession').its('response.statusCode').should('eq', 200)
    cy.contains('li.card', updatedTitle).should('contain', '1 joined')
    cy.reload()
    cy.wait('@listSessions')
    cy.contains('li.card', updatedTitle).should('contain', '1 joined')

    cy.contains('button', 'Sign Out').click()
    login(ownerEmail)
    cy.wait('@listSessions')
    cy.on('window:confirm', () => true)
    cy.contains('li.card', updatedTitle).within(() => cy.contains('button', 'Delete').click())
    cy.wait('@deleteSession').its('response.statusCode').should('eq', 200)
    cy.contains('li.card', updatedTitle).should('not.exist')
    cy.reload()
    cy.wait('@listSessions')
    cy.contains('li.card', updatedTitle).should('not.exist')

    cy.window().then((win) => {
      const token = win.localStorage.getItem('studysync_token')
      return cy.request({
        url: `/api/sessions/${sessionId}`,
        headers: { Authorization: `Bearer ${token}` },
        failOnStatusCode: false,
      })
    }).its('status').should('eq', 404)
  })
})
