// deploy trigger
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
      // --- YOUR OLD UPLOAD CODE - DO NOT TOUCH ---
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

      // --- NEW: TRANSCRIBE ONE 30s CHUNK ---
      if (url.pathname === '/transcribe' && request.method === 'POST') {
        const audio = await request.arrayBuffer()
        const result = await env.AI.run("@cf/openai/whisper", {
          audio: [...new Uint8Array(audio)],
        })
        return json(result)
      }

      // --- NEW: PICK KEY POINTS ---
      if (url.pathname === '/pick' && request.method === 'POST') {
        const { transcript } = await request.json()
        const prompt = `You are a church video editor. Read this sermon transcript with timestamps. Pick the 5-8 most powerful, self-contained moments that together summarize the whole message. Total duration of all clips together must be 30 seconds to 3 minutes. Each clip must be 10-30 seconds long. Do not pick overlapping clips. Return ONLY valid JSON like this: {"clips":[{"start":72,"end":95,"text":"exact quote","reason":"why this matters"}]} Transcript: ${transcript}`
        const ai = await env.AI.run("@cf/meta/llama-3.3-70b-instruct", {
          messages: [{ role: "user", content: prompt }],
        })
        return json(ai)
      }

      return json({ error: 'not found' }, 404)
    } catch (e) {
      return json({ error: e.message || String(e) }, 500)
    }
  }
}
