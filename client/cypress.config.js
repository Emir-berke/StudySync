import { defineConfig } from 'cypress'
import { createRequire } from 'node:module'

const requireServer = createRequire(new URL('../server/package.json', import.meta.url))

export default defineConfig({
  video: true,
  screenshotOnRunFailure: true,
  screenshotsFolder: '../docs/evidence/cypress/screenshots',
  videosFolder: '../docs/evidence/cypress/videos',
  viewportWidth: 1280,
  viewportHeight: 800,
  e2e: {
    baseUrl: 'http://localhost:5173',
    supportFile: false,
    setupNodeEvents(on, config) {
      on('task', {
        async seedAuthUsers() {
          // Fixtures may only touch an explicitly named, disposable local DB.
          // Never point the app or this test at Atlas/production.
          const uri = process.env.E2E_MONGO_URI
          if (!uri) throw new Error('Set E2E_MONGO_URI to a disposable local studysync_e2e database')
          const parsed = new URL(uri)
          if (parsed.protocol !== 'mongodb:' || !['127.0.0.1', 'localhost'].includes(parsed.hostname)
            || parsed.pathname !== '/studysync_e2e'
            || new URL(config.baseUrl).hostname !== 'localhost') {
            throw new Error('Auth E2E fixtures require localhost and the studysync_e2e database')
          }
          const mongoose = requireServer('mongoose')
          const bcrypt = requireServer('bcryptjs')
          const connection = await mongoose.createConnection(uri).asPromise()
          try {
            const users = connection.collection('users')
            const passwordHash = await bcrypt.hash('E2ePassword123!', 10)
            const admin = await users.findOneAndUpdate(
              { email: 'scrum11-admin@example.test' },
              { $set: { name: 'E2E Admin', passwordHash, role: 'admin' } },
              { upsert: true, returnDocument: 'after' },
            )
            return { adminId: admin._id.toString() }
          } finally {
            await connection.close()
          }
        },
        async seedSessionUsers() {
          // Session E2E fixtures are restricted to a disposable local database.
          const uri = process.env.E2E_MONGO_URI
          if (!uri) throw new Error('Set E2E_MONGO_URI to a disposable local studysync_e2e database')
          const parsed = new URL(uri)
          if (parsed.protocol !== 'mongodb:' || !['127.0.0.1', 'localhost'].includes(parsed.hostname)
            || parsed.pathname !== '/studysync_e2e'
            || new URL(config.baseUrl).hostname !== 'localhost') {
            throw new Error('Session E2E fixtures require localhost and the studysync_e2e database')
          }

          const mongoose = requireServer('mongoose')
          const bcrypt = requireServer('bcryptjs')
          const connection = await mongoose.createConnection(uri).asPromise()
          try {
            const users = connection.collection('users')
            const passwordHash = await bcrypt.hash('E2ePassword123!', 10)
            const fixtures = [
              { email: 'scrum12-owner@example.test', name: 'SCRUM-12 E2E Owner' },
              { email: 'scrum12-member@example.test', name: 'SCRUM-12 E2E Member' },
            ]

            for (const fixture of fixtures) {
              await users.updateOne(
                { email: fixture.email },
                {
                  $set: {
                    ...fixture,
                    passwordHash,
                    role: 'student',
                  },
                },
                { upsert: true },
              )
            }

            const owner = await users.findOne({ email: fixtures[0].email })
            const sessions = connection.collection('sessions')
            const oldSessions = await sessions
              .find({
                createdBy: owner._id,
                title: { $regex: '^SCRUM-12 E2E ' },
              })
              .project({ _id: 1 })
              .toArray()
            const oldSessionIds = oldSessions.map((session) => session._id)

            if (oldSessionIds.length > 0) {
              await connection
                .collection('tasks')
                .deleteMany({ session: { $in: oldSessionIds } })
              await sessions.deleteMany({ _id: { $in: oldSessionIds } })
            }

            return { ownerId: owner._id.toString() }
          } finally {
            await connection.close()
          }
        },
      })
      return config
    },
  },
})
