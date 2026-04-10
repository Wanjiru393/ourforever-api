import { Router } from 'express'
import { Resend } from 'resend'
import rateLimit from 'express-rate-limit'

const router = Router()

// Lazily initialised so the server starts even without a key set yet
function getResend() {
  if (!process.env.RESEND_API_KEY || process.env.RESEND_API_KEY.startsWith('re_xxx')) {
    throw new Error('RESEND_API_KEY is not configured in .env')
  }
  return new Resend(process.env.RESEND_API_KEY)
}

// Stricter limit for the contact form: 5 submissions per hour per IP
const contactLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: 'Too many submissions, please try again later.' },
})

// Escape HTML to prevent injected content in emails
function escape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

router.post('/', contactLimit, async (req, res) => {
  const { name, email, partnerName, weddingDate, packageInterest, message } = req.body

  // Basic validation
  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'Name, email, and message are required.' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' })
  }
  if (message.trim().length < 10) {
    return res.status(400).json({ error: 'Message is too short.' })
  }

  const safeName    = escape(name)
  const safeEmail   = escape(email)
  const safePartner = partnerName   ? escape(partnerName)   : null
  const safeDate    = weddingDate   ? escape(weddingDate)   : null
  const safePkg     = packageInterest ? escape(packageInterest) : null
  const safeMsg     = escape(message).replace(/\n/g, '<br/>')

  try {
    const resend = getResend()
    // Notify the business owner
    await resend.emails.send({
      from: process.env.FROM_EMAIL || 'onboarding@resend.dev',
      to: process.env.OWNER_EMAIL,
      subject: `New inquiry from ${safeName}`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1b1b1b">
          <h2 style="color:#7ab2e8">New Inquiry — Our Forever</h2>
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="padding:8px 0;font-weight:bold">Name</td><td>${safeName}</td></tr>
            <tr><td style="padding:8px 0;font-weight:bold">Email</td><td><a href="mailto:${safeEmail}">${safeEmail}</a></td></tr>
            ${safePartner ? `<tr><td style="padding:8px 0;font-weight:bold">Partner</td><td>${safePartner}</td></tr>` : ''}
            ${safeDate    ? `<tr><td style="padding:8px 0;font-weight:bold">Wedding date</td><td>${safeDate}</td></tr>` : ''}
            ${safePkg     ? `<tr><td style="padding:8px 0;font-weight:bold">Package interest</td><td>${safePkg}</td></tr>` : ''}
          </table>
          <h3>Message</h3>
          <p style="background:#f5f5f5;padding:16px;border-radius:6px">${safeMsg}</p>
        </div>
      `,
    })

    // Send a confirmation to the person who enquired
    await resend.emails.send({
      from: process.env.FROM_EMAIL || 'onboarding@resend.dev',
      to: safeEmail,
      subject: `We received your inquiry, ${safeName}!`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1b1b1b">
          <h2 style="color:#7ab2e8">Thanks for reaching out!</h2>
          <p>Hi ${safeName},</p>
          <p>We've received your inquiry and will get back to you within <strong>24 hours</strong>.</p>
          <p>In the meantime, feel free to browse our gallery for inspiration.</p>
          <br/>
          <p>Warmly,<br/><strong>Our Forever</strong></p>
        </div>
      `,
    })

    res.json({ success: true })
  } catch (err) {
    console.error('[contact] Resend error:', err)
    res.status(500).json({ error: 'Failed to send message. Please try again.' })
  }
})

export default router
