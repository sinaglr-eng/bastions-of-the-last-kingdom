import worker from './worker.js';

export default {
  fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return new Response('Not found.', {status: 404});
    }

    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) {
      return Response.json({error: 'Origin not allowed.'}, {status: 403});
    }

    return worker.fetch(request, env, ctx);
  },
};
