/** One sign-up, password or e-mail change mail, already rendered. */
export interface AuthMail {
  /** The auth run id: a retry of the same mail is dropped by Resend. */
  runId: string
  to: string
  from: string
  subject: string
  html: string
  text: string
  label: string
}

/** Sends through Resend, where dishloopr.com is verified with its own DKIM key. Throws when it is not accepted. */
export async function sendAuthMailViaResend(mail: AuthMail, apiKey: string | undefined, fetchImpl: typeof fetch = fetch): Promise<void> {
  if (!apiKey) throw new Error('RESEND_API_KEY is not configured')
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `auth-${mail.runId}`,
    },
    body: JSON.stringify({
      from: mail.from,
      to: [mail.to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      tags: [{ name: 'template', value: `auth_${mail.label}` }],
    }),
    signal: AbortSignal.timeout(3000),
  })
  // The body can echo the request, so only the status reaches the logs.
  if (!res.ok) throw new Error(`Resend ${res.status}`)
}

/**
 * Tries the first route and uses the second one when it fails, so a problem at Resend never
 * leaves someone without a password or activation mail.
 */
export async function withFallback(first: (req: Request) => Promise<Response>, second: (req: Request) => Promise<Response>, req: Request): Promise<Response> {
  const copy = req.clone()
  try {
    return await first(req)
  } catch (error) {
    console.error('[auth-mail] Resend route failed, using the Lovable route:', error instanceof Error ? error.message : 'unknown')
    return await second(copy)
  }
}
