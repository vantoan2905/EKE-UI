import { useEffect, useState } from 'react'
import { API_BASE_URL, TOKEN_KEY } from '../lib/auth'

export function OcrResultImage({ alt, path }: { alt: string; path?: string }) {
  const [preview, setPreview] = useState('')

  useEffect(() => {
    setPreview('')
    const token = sessionStorage.getItem(TOKEN_KEY)
    const ownedImage = path && (/^\/ocr\/images\/[a-f0-9-]{36}$/.test(path)
      || /^\/documents\/[a-f0-9-]{36}\/versions\/[a-f0-9-]{36}\/artifacts\/[a-f0-9-]{36}$/.test(path))
    if (!token || !path || !ownedImage) return
    const request = new AbortController()
    let url: string | undefined
    void (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}${path}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: request.signal,
        })
        if (!response.ok) return
        const image = await response.blob()
        if (request.signal.aborted || !['image/png', 'image/jpeg', 'image/webp'].includes(image.type)) return
        url = URL.createObjectURL(image)
        setPreview(url)
      } catch {
        // Keep the alt text visible if this image cannot be retrieved.
      }
    })()
    return () => {
      request.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [path])

  return preview ? <img className="ocr-result-image" src={preview} alt={alt} /> : <span>{alt}</span>
}
