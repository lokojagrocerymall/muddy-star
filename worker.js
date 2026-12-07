export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': '*',
    }
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
    const url = new URL(request.url)
    const key = url.searchParams.get('key')
    const uploadId = url.searchParams.get('uploadId')
    const partNumber = Number(url.searchParams.get('partNumber'))
    try {
      if (url.pathname === '/start') {
        const m = await env.BUCKET.createMultipartUpload(key)
        return Response.json({ uploadId: m.uploadId }, { headers: cors })
      }
      if (url.pathname === '/part') {
        const part = await env.BUCKET.resumeMultipartUpload(key, uploadId).uploadPart(partNumber, request.body)
        return Response.json({ etag: part.etag }, { headers: cors })
      }
      if (url.pathname === '/complete') {
        const { parts } = await request.json()
        await env.BUCKET.resumeMultipartUpload(key, uploadId).complete(parts)
        return Response.json({ ok: true }, { headers: cors })
      }
      return Response.json({ error: 'not found' }, { status: 404, headers: cors })
    } catch (e) {
      return Response.json({ error: e.message }, { status: 500, headers: cors })
    }
  }
}

//trigger build
