export function health(_req, res) {
  res.ok({
    status: 'ok',
    service: 'getcontact-webos',
    version: '1.0.0',
    time: new Date().toISOString(),
  });
}
