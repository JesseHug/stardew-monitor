// A socket is healthy only after a new agent reading arrives. Timers belong to
// this foreground visit, so a retry cannot reopen a socket after leaving it.
window.createReportStream = function createReportStream(options) {
  let session = 0, running = false, socket = null, timer, lifetime;
  let failures = 0, nextSnapshot = 0, subscription;
  const available = () => !document.hidden && navigator.onLine !== false;
  function detach() {
    clearTimeout(timer);
    if (!socket) return;
    socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
    socket.close();
    socket = null;
  }
  function stop() {
    running = false;
    session++;
    detach();
    clearTimeout(lifetime);
  }
  function fail() {
    detach();
    if (!running || !available()) return;
    failures++;
    const delay = Math.min(30000, 1000 * 2 ** Math.min(failures - 1, 5));
    timer = setTimeout(connect, delay);
    options.onStale();
    if (failures >= 2 && Date.now() >= nextSnapshot) {
      nextSnapshot = Date.now() + 120000;
      options.snapshot();
    }
  }
  function arm() {
    clearTimeout(timer);
    timer = setTimeout(fail, options.silence());
  }
  function subscribe() {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    const payload = JSON.stringify(options.subscription());
    if (payload === subscription) return;
    try { socket.send(payload); subscription = payload; } catch { fail(); }
  }
  function connect() {
    if (!running || !available()) return;
    subscription = null;
    try {
      const url = new URL(options.base + '/api/ws');
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.searchParams.set('subscribe', options.subscription().scope);
      const token = options.token();
      if (token && url.host !== location.host) url.searchParams.set('token', token);
      socket = new WebSocket(url.href);
    } catch { fail(); return; }
    const current = socket;
    arm();
    current.onopen = subscribe;
    current.onclose = current.onerror = () => { if (socket === current) fail(); };
    current.onmessage = event => {
      if (socket !== current || !available()) return;
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (options.message(msg)) { failures = 0; arm(); }
    };
  }
  return {
    stop, subscribe,
    get socket() { return socket; },
    get session() { return session; },
    start() {
      if (running || !available()) return;
      running = true;
      failures = 0;
      nextSnapshot = Math.max(nextSnapshot, Date.now() + 120000);
      const minutes = Number(options.minutes());
      if (minutes > 0) lifetime = setTimeout(() => { stop(); options.onTimeout(); }, minutes * 60000);
      connect();
    }
  };
};
