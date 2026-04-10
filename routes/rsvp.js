import { Router } from 'express'
import { Resend } from 'resend'
import { getSupabase } from '../lib/supabase.js'
import rateLimit from 'express-rate-limit'

function getResend() {
  if (!process.env.RESEND_API_KEY || process.env.RESEND_API_KEY.startsWith('re_xxx')) return null
  return new Resend(process.env.RESEND_API_KEY)
}

function escape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const router = Router()

const rsvpLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Too many submissions, please try again later.' },
})

// POST /api/rsvp
// Body: { invitationId, guestName, email, attending, plusOne, dietary, message }
router.post('/', rsvpLimit, async (req, res) => {
  const { invitationId, guestName, attending, email, plusOne, dietary, message } = req.body

  if (!invitationId || !guestName?.trim()) {
    return res.status(400).json({ error: 'invitationId and guestName are required' })
  }
  if (typeof attending !== 'boolean') {
    return res.status(400).json({ error: 'attending must be true or false' })
  }

  try {
    const supabase = getSupabase()

    // Verify the invitation exists
    const { data: invite, error: inviteErr } = await supabase
      .from('invitations')
      .select('id')
      .eq('id', invitationId)
      .single()

    if (inviteErr || !invite) {
      return res.status(404).json({ error: 'Invitation not found' })
    }

    const { error } = await supabase.from('rsvps').insert({
      invitation_id: invitationId,
      guest_name: guestName.trim(),
      email: email?.trim() || null,
      attending,
      plus_one: plusOne ?? false,
      dietary_requirements: dietary?.trim() || null,
      message: message?.trim() || null,
    })

    if (error) throw error

    // Email notification to owner
    const resend = getResend()
    if (resend && process.env.OWNER_EMAIL) {
      const safeName = escape(guestName.trim())
      const safeEmail = email?.trim() ? escape(email.trim()) : null
      const attending_label = attending ? '✅ Attending' : '❌ Not attending'
      resend.emails.send({
        from: process.env.FROM_EMAIL || 'onboarding@resend.dev',
        to: process.env.OWNER_EMAIL,
        subject: `New RSVP from ${safeName}`,
        html: `
          <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1b1b1b">
            <h2 style="color:#7ab2e8">New RSVP — Our Forever</h2>
            <table style="width:100%;border-collapse:collapse">
              <tr><td style="padding:8px 0;font-weight:bold">Guest</td><td>${safeName}</td></tr>
              <tr><td style="padding:8px 0;font-weight:bold">Status</td><td>${attending_label}</td></tr>
              ${safeEmail ? `<tr><td style="padding:8px 0;font-weight:bold">Email</td><td>${safeEmail}</td></tr>` : ''}
              ${plusOne ? `<tr><td style="padding:8px 0;font-weight:bold">Plus one</td><td>Yes</td></tr>` : ''}
              ${dietary?.trim() ? `<tr><td style="padding:8px 0;font-weight:bold">Dietary</td><td>${escape(dietary.trim())}</td></tr>` : ''}
              ${message?.trim() ? `<tr><td style="padding:8px 0;font-weight:bold">Message</td><td>${escape(message.trim())}</td></tr>` : ''}
            </table>
          </div>
        `,
      }).catch(e => console.error('[rsvp] email error:', e.message))
    }

    res.json({ success: true })
  } catch (err) {
    console.error('[rsvp]', err.message)
    res.status(500).json({ error: 'Failed to save RSVP' })
  }
})

export default router
