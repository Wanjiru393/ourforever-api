import { Router } from 'express'
import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import { getS3Client, publicUrl } from '../lib/s3.js'

const router = Router()

// GET /api/gallery
// Returns all images stored under the gallery/ prefix in S3
router.get('/', async (_req, res) => {
  try {
    const s3 = getS3Client()

    const response = await s3.send(new ListObjectsV2Command({
      Bucket: process.env.S3_BUCKET_NAME,
      Prefix: 'gallery/',
      MaxKeys: 100,
    }))

    const items = (response.Contents ?? [])
      .filter(obj => obj.Key !== 'gallery/') // exclude the folder placeholder
      .map(obj => ({
        key: obj.Key,
        url: publicUrl(obj.Key),
        lastModified: obj.LastModified,
      }))
      .sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified))

    res.json({ items })
  } catch (err) {
    console.error('[gallery]', err.message)
    res.status(500).json({ error: 'Failed to load gallery', items: [] })
  }
})

export default router
