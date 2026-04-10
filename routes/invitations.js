import { Router } from 'express'
import { getSupabase } from '../lib/supabase.js'

const router = Router()

// GET /api/invitations/:slug
// Returns the invitation details for a given couple slug (e.g. "emma-and-luca")
router.get('/:slug', async (req, res) => {
  const { slug } = req.params

  try {
    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('invitations')
      .select('*')
      .eq('slug', slug)
      .single()

    if (error || !data) {
      return res.status(404).json({ error: 'Invitation not found' })
    }

    res.json(data)
  } catch (err) {
    console.error('[invitations]', err.message)
    res.status(500).json({ error: 'Failed to load invitation' })
  }
})

export default router
