export const config = {
  runtime: 'edge',
}

export default async function handler(req: Request) {
  const url = new URL(req.url)
  const targetUrl = `https://new-litera-backend.vercel.app${url.pathname}${url.search}`


  const headers = new Headers(req.headers)
  headers.delete('host')
  headers.set('x-api-key', process.env.API_SECRET_KEY || '')

  const response = await fetch(targetUrl, {
    method: req.method,
    headers,
    body: req.method !== 'GET' && req.method !== 'HEAD' ? req.body : undefined,
  })

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  })
}
