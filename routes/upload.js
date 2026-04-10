import { Router } from 'express'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { randomUUID } from 'crypto'
import { getS3Client, publicUrl } from '../lib/s3.js'

const router = Router()

const ALLOWED_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

// POST /api/upload/presign
// Body: { filename: string, contentType: string, folder?: 'gallery' | 'invitations' }
// Returns: { uploadUrl, key, publicUrl }
//
// Flow:
//   1. Frontend calls this endpoint to get a presigned PUT URL
//   2. Frontend uploads the file directly to S3 using that URL (PUT request)
//   3. Frontend uses publicUrl to display the image immediately
router.post('/presign', async (req, res) => {
  const { filename, contentType, folder = 'gallery' } = req.body

  if (!filename || !contentType) {
    return res.status(400).json({ error: 'filename and contentType are required' })
  }

  const ext = ALLOWED_TYPES[contentType]
  if (!ext) {
    return res.status(400).json({ error: 'Only jpeg, png, webp, and gif images are allowed' })
  }

  const allowedFolders = ['gallery', 'invitations']
  if (!allowedFolders.includes(folder)) {
    return res.status(400).json({ error: 'Invalid folder' })
  }

  try {
    const s3 = getS3Client()
    const key = `${folder}/${randomUUID()}.${ext}`

    const command = new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
      ContentType: contentType,
    })

    // Presigned URL expires in 5 minutes — enough time for the frontend to upload
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 })

    res.json({ uploadUrl, key, publicUrl: publicUrl(key) })
  } catch (err) {
    console.error('[upload]', err.message)
    res.status(500).json({ error: 'Failed to generate upload URL' })
  }
})

export default router
