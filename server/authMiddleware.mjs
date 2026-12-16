export function createAuthMiddleware(verifyToken) {
  return async function requireAuth(req, res, next) {
    const header = req.get('authorization') ?? ''
    const match = /^Bearer\s+([^\s]+)$/i.exec(header)
    if (!match) return res.status(401).json({ success: false, error: 'Sign in to continue.' })
    try {
      const identity = await verifyToken(match[1])
      if (!identity?.user?.id || !identity.client) return res.status(401).json({ success: false, error: 'Your session is invalid or expired. Please sign in again.' })
      req.user = identity.user
      req.supabase = identity.client
      return next()
    } catch {
      return res.status(401).json({ success: false, error: 'Your session is invalid or expired. Please sign in again.' })
    }
  }
}
