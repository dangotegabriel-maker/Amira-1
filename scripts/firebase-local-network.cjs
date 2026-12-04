'use strict';
// Inherited by the Firebase CLI and Node Functions workers through NODE_OPTIONS.
// Do not allow real-project configuration to become outbound cloud access.
const net = require('node:net');
const originalConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : net._normalizeArgs(args)[0];
  const host = String(options.host || 'localhost').toLowerCase();
  if (options.path) {
  return originalConnect.apply(this, args);
}
if (!['localhost', '127.0.0.1', '::1', '0.0.0.0', '::', '::ffff:127.0.0.1'].includes(host)) {
    const error = new Error('AMIRA local tooling blocked a non-loopback connection. No cloud fallback is permitted.');
    error.code = 'AMIRA_LOCAL_ONLY';
    process.nextTick(() => this.destroy(error));
    return this;
  }
  return originalConnect.apply(this, args);
};
