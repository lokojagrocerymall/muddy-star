const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    try {
      if (url.pathname === '/start' && request.method === 'POST') {
        const key = url.searchParams.get('key')
        const mp = await env.BUCKET.createMultipartUpload(key)
        return json({ uploadId: mp.uploadId, key })
      }
      if (url.pathname === '/part' && request.method === 'POST') {
        const key = url.searchParams.get('key')
        const uploadId = url.searchParams.get('uploadId')
        const partNumber = Number(url.searchParams.get('partNumber'))
        const body = await request.arrayBuffer()
        const mp = env.BUCKET.resumeMultipartUpload(key, uploadId)
        const part = await mp.uploadPart(partNumber, body)
        return json({ etag: part.etag })
      }
      if (url.pathname === '/complete' && request.method === 'POST') {
        const key = url.searchParams.get('key')
        const uploadId = url.searchParams.get('uploadId')
        const { parts } = await request.json()
        const fixedParts = parts.map(p => ({
          etag: p.etag || p.ETag,
          partNumber: p.partNumber || p.PartNumber
        }))
        const mp = env.BUCKET.resumeMultipartUpload(key, uploadId)
        await mp.complete(fixedParts)
        return json({ ok: true, key })
      }
      return json({ error: 'not found' }, 404)
    } catch (e) {
      return json({ error: e.message || String(e) }, 500)
    }
  }
}
