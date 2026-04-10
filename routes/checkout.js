import express from 'express'
import Stripe from 'stripe'

const router = express.Router()

const PLANS = {
  canva: {
    name: 'Canva Template',
    amount: 500,
    description: 'Editable Canva video template, personalised & downloadable immediately.',
  },
  digital: {
    name: 'Digital Invitation',
    amount: 1000,
    description: 'Professionally designed animated invitation with custom website page.',
  },
  venue: {
    name: 'Venue Artwork Package',
    amount: 1500,
    description: 'Digital Invitation + watercolor artist painting of your venue.',
  },
}

// POST /api/checkout  { plan: 'canva' | 'digital' | 'venue' }
router.post('/', async (req, res) => {
  const { plan } = req.body
  const tier = PLANS[plan]
  if (!tier) return res.status(400).json({ error: 'Invalid plan.' })

  const key = process.env.STRIPE_SECRET_KEY
  if (!key) return res.status(500).json({ error: 'Stripe not configured.' })

  const stripe = new Stripe(key, { apiVersion: '2024-06-20' })
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: [
        {
          price_data: {
            currency: 'aud',
            product_data: { name: tier.name, description: tier.description },
            unit_amount: tier.amount,
          },
          quantity: 1,
        },
      ],
      success_url: `${frontendUrl}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontendUrl}/#pricing`,
    })
    res.json({ url: session.url })
  } catch (err) {
    console.error('Stripe error:', err.message)
    res.status(500).json({ error: 'Could not create checkout session.' })
  }
})

export default router
