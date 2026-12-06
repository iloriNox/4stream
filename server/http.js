const fail = (status, message) => Object.assign(new Error(message), { status });
const ipOf = (req) => req.headers['x-real-ip'] || req.socket.remoteAddress;

const readBytes = (req, limit) => new Promise((resolve, reject) => {
  const chunks = [];
  let size = 0;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > limit) req.destroy(fail(413, 'Body too large'));
    else chunks.push(chunk);
  });
  req.on('end', () => resolve(Buffer.concat(chunks)));
  req.on('error', reject);
});

const readBody = async (req) => String(await readBytes(req, 10000));

const readJson = async (req) => {
  try {
    return JSON.parse(await readBody(req));
  } catch {
    throw fail(400, 'Bad JSON');
  }
};

module.exports = { fail, ipOf, readBytes, readBody, readJson };
