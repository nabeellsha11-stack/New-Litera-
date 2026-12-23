export default async function handler(req: any, res: any) {
  const urlObj = new URL(req.url, `http://${req.headers.host}`)
  const targetPath = urlObj.searchParams.get('path') || ''
  urlObj.searchParams.delete('path')
  const queryString = urlObj.searchParams.toString()

  // Hapus semua spasi di sekitar domain backend di bawah ini
  const baseUrl = 'https://new-litera-backend.vercel.app/api/' + targetPath
  const targetUrl = queryString ? `${baseUrl}?${queryString}` : baseUrl

  const headers: Record<string, string> = {
    'x-api-key': process.env.API_SECRET_KEY || '',
  }

  if (req.headers['content-type']) headers['content-type'] = req.headers['content-type']
  if (req.headers['cookie']) headers['cookie'] = req.headers['cookie']
  if (req.headers['authorization']) headers['authorization'] = req.headers['authorization']

  // A cover or a picture is sent as raw bytes (Content-Type image/webp, image/jpeg or image/png). Vercel only
  // parses JSON, text and forms into req.body; for a picture req.body is undefined (or a Buffer), so the bytes
  // are read from the request itself and passed on unchanged. JSON.stringify would break them.
  let body: string | Uint8Array<ArrayBuffer> | undefined
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (typeof req.body === 'string') body = req.body
    else if (Buffer.isBuffer(req.body)) body = new Uint8Array(req.body)
    else if (req.body !== undefined) body = JSON.stringify(req.body)
    else {
      const chunks: Buffer[] = []
      for await (const chunk of req) chunks.push(Buffer.from(chunk))
      if (chunks.length > 0) body = new Uint8Array(Buffer.concat(chunks))
    }
  }

  try {
    const response = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
    })

    const setCookie = response.headers.get('set-cookie')
    if (setCookie) res.setHeader('set-cookie', setCookie)

    const contentType = response.headers.get('content-type')
    if (contentType) res.setHeader('content-type', contentType)

    const data = await response.text()
    return res.status(response.status).send(data)
  } catch {
    return res.status(502).json({ message: 'Gagal terhubung ke server backend' })
  }
}
