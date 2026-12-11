export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/hello') {
      return Response.json({
        message: 'Hello from Cloudflare Worker!',
        runtime: 'workerd',
        time: new Date().toISOString(),
        colo: (request as Request & { cf?: { colo?: string } }).cf?.colo ?? 'local',
      })
    }

    return new Response(null, { status: 404 })
  },
}

