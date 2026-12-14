export async function proxyRequest(request: Request): Promise<Response> {
  const backend = process.env.BACKEND_URL;
  const gatewaySecret = process.env.GATEWAY_SECRET;
  if (!backend || !backend.startsWith('https://') || !gatewaySecret) {
    return Response.json({ error: 'The API gateway is not configured' }, { status: 503 });
  }
  const original = new URL(request.url);
  const route = original.searchParams.get('route') || '';
  original.searchParams.delete('route');
  if (!/^[a-zA-Z0-9/._-]+$/.test(route) || route.includes('..')) {
    return Response.json({ error: 'Invalid API route' }, { status: 400 });
  }
  const target = new URL('/api/' + route, backend);
  target.search = original.searchParams.toString();
  try {
    const headers = new Headers(request.headers);
    for (const name of [
      'host',
      'connection',
      'content-length',
      'accept-encoding',
      'transfer-encoding',
      'x-forwarded-for',
      'x-real-ip',
      'x-portfolio-gateway-key',
      'x-portfolio-client-ip',
    ])
      headers.delete(name);
    headers.set('accept-encoding', 'identity');
    const forwarded = request.headers.get('x-vercel-forwarded-for');
    if (forwarded) headers.set('x-portfolio-client-ip', forwarded.split(',')[0].trim());
    headers.set('x-portfolio-gateway-key', gatewaySecret);
    // Web Request preserves the original multipart bytes and JSON body on Vercel.
    const body = request.body ? await request.arrayBuffer() : undefined;
    if (body && body.byteLength > 6 * 1024 * 1024) {
      return Response.json({ error: 'Request body is too large' }, { status: 413 });
    }
    const response = await fetch(target, {
      method: request.method,
      headers,
      ...(body ? { body } : {}),
      redirect: 'manual',
      signal: AbortSignal.timeout(25000),
    });
    const responseHeaders = new Headers(response.headers);
    for (const name of ['content-length', 'content-encoding', 'transfer-encoding', 'connection'])
      responseHeaders.delete(name);
    responseHeaders.delete('set-cookie');
    for (const cookie of response.headers.getSetCookie())
      responseHeaders.append('set-cookie', cookie);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch {
    return Response.json({ error: 'The backend is temporarily unavailable' }, { status: 502 });
  }
}
export default { fetch: proxyRequest };
