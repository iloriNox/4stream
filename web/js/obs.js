const OUTPUTS = 64;

async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

export class Obs extends EventTarget {
  connect(port, password) {
    this.close();
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}`);
      let ready = false;
      this.ws = ws;
      this.pending = new Map();
      this.next = 1;
      ws.onclose = (event) => {
        for (const p of this.pending.values()) p.reject(new Error('OBS closed the connection.'));
        this.pending.clear();
        if (!ready) {
          reject(new Error(event.code === 4009 ? 'Wrong password. Copy it again from Show Connect Info in OBS.'
            : 'Could not reach OBS. Open OBS and tick Enable in Tools, WebSocket Server Settings.'));
        }
        if (this.ws === ws) this.dispatchEvent(new Event('close'));
      };
      ws.onmessage = async (event) => {
        const { op, d } = JSON.parse(event.data);
        if (op === 0) {
          const identify = { rpcVersion: 1, eventSubscriptions: OUTPUTS };
          if (d.authentication) {
            if (!password) {
              reject(new Error('OBS asks for a password. Paste it from Show Connect Info.'));
              return ws.close();
            }
            if (!crypto.subtle) {
              reject(new Error('Password login needs the https:// site. Or untick Enable Authentication in OBS.'));
              return ws.close();
            }
            const secret = await hash(password + d.authentication.salt);
            identify.authentication = await hash(secret + d.authentication.challenge);
          }
          ws.send(JSON.stringify({ op: 1, d: identify }));
        } else if (op === 2) {
          ready = true;
          resolve();
        } else if (op === 5) {
          this.dispatchEvent(new CustomEvent('obs', { detail: d }));
        } else if (op === 7) {
          const p = this.pending.get(d.requestId);
          if (!p) return;
          this.pending.delete(d.requestId);
          if (d.requestStatus.result) p.resolve(d.responseData || {});
          else p.reject(new Error(d.requestStatus.comment || `OBS error ${d.requestStatus.code}`));
        }
      };
    });
  }

  call(requestType, requestData) {
    if (this.ws?.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Connect to OBS first.'));
    const requestId = String(this.next++);
    this.ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
    return new Promise((resolve, reject) => this.pending.set(requestId, { resolve, reject }));
  }

  close() {
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }
}
