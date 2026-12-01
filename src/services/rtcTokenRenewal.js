// Per-join ownership: an old request must never renew a replacement call.
// Failure is terminal for this controller; the call screen owns safe teardown.
export const createRtcTokenRenewal = ({ credentials, fetchCredentials, applyToken, isCurrent, onFailure }) => {
  const identity = { appId: credentials.appId, channelName: credentials.channelName, rtcUid: credentials.rtcUid };
  let active = true, pending = null, timer, deadline;
  let expiresAt = credentials.expiresAt;
  const current = () => active && isCurrent();
  const stop = () => { active = false; clearTimeout(timer); clearTimeout(deadline); };
  const fail = () => {
    if (!current()) { stop(); return; }
    stop();
    onFailure(); // Never expose a provider token or response in logs/UI.
  };
  const schedule = () => {
    clearTimeout(timer);
    if (!current()) return;
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) { fail(); return; }
    timer = setTimeout(renew, Math.max(0, expiresAt - Date.now() - 60000));
  };
  const renew = () => {
    if (!current()) return Promise.resolve();
    if (pending) return pending;
    clearTimeout(timer);
    if (Date.now() >= expiresAt) { fail(); return Promise.resolve(); }
    const deadlineAt = Math.min(Date.now() + 15000, expiresAt);
    deadline = setTimeout(fail, deadlineAt - Date.now());
    pending = Promise.resolve().then(() => current() ? fetchCredentials() : null).then(next => {
      if (!current()) return;
      // Timers can be delayed while JS is suspended; enforce the deadline on
      // the response too, before touching the native engine.
      if (Date.now() >= deadlineAt) throw new Error('Renewal deadline elapsed.');
      if (!next || typeof next.token !== 'string' || !next.token
        || Object.keys(identity).some(key => next[key] !== identity[key])
        || !Number.isFinite(next.expiresAt) || next.expiresAt <= Date.now() + 60000
        || next.expiresAt <= expiresAt) throw new Error('Invalid renewal credentials.');
      if (applyToken(next.token) !== 0) throw new Error('Native renewal failed.');
      expiresAt = next.expiresAt;
      schedule();
    }).catch(fail).finally(() => { clearTimeout(deadline); pending = null; });
    return pending;
  };
  schedule();
  return { renew, stop, expire: fail };
};
