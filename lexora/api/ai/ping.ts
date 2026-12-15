// Temporary diagnostic endpoint: no imports, verifies the functions
// runtime itself. Remove once /api/ai/word is confirmed working.
export default function handler(_req: unknown, res: { status: (code: number) => { json: (body: unknown) => void } }): void {
  res.status(200).json({ ok: true, runtime: 'ping' });
}
