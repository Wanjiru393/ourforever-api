import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import rateLimit from 'express-rate-limit'
import contactRouter from './routes/contact.js'
import galleryRouter from './routes/gallery.js'
import uploadRouter from './routes/upload.js'
import invitationsRouter from './routes/invitations.js'
import rsvpRouter from './routes/rsvp.js'
import checkoutRouter from './routes/checkout.js'

dotenv.config()

const app = express()

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',').map(o => o.trim())

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (curl, Render health checks, etc.)
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true)
    cb(new Error('Not allowed by CORS'))
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  credentials: true,
}))

app.use(express.json())

// Global rate limit: 100 requests per 15 minutes per IP
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
}))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() })
})

app.use('/api/contact', contactRouter)
app.use('/api/gallery', galleryRouter)
app.use('/api/upload', uploadRouter)
app.use('/api/invitations', invitationsRouter)
app.use('/api/rsvp', rsvpRouter)
app.use('/api/checkout', checkoutRouter)

// 404 fallback
app.use((_req, res) => res.status(404).json({ error: 'Not found' }))

const PORT = process.env.PORT || 3001
app.listen(PORT, () => {
  console.log(`\n  API running → http://localhost:${PORT}`)
  console.log(`  Health check → http://localhost:${PORT}/api/health\n`)
})
