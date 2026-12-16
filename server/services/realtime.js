const orderClients = new Set();
const catalogClients = new Set();

function initSseResponse(res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }
}

function subscribeStream(clients, req, res, initialEvent = 'connected') {
  initSseResponse(res);
  res.write(`event: ${initialEvent}\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  clients.add(res);

  const keepAlive = setInterval(() => {
    try {
      res.write(':keepalive\n\n');
    } catch {
      clearInterval(keepAlive);
      clients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    clients.delete(res);
  });
}

function broadcastTo(clients, eventName, payload) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
}

export function subscribeOrders(req, res) {
  subscribeStream(orderClients, req, res, 'connected');
}

export function subscribeCatalog(req, res) {
  subscribeStream(catalogClients, req, res, 'connected');
}

export function broadcastOrderEvent(eventName, payload) {
  broadcastTo(orderClients, eventName, payload);
}

export function broadcastCatalogEvent(eventName, payload) {
  broadcastTo(catalogClients, eventName, payload);
}
