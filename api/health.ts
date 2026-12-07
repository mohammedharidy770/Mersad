export default function handler(_req: any, res: any) {
  res.status(200).json({ ok: true, service: 'mersad-api', timestamp: new Date().toISOString() });
}
