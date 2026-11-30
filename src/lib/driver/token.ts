export function isDriverAccessToken(token: string) {
  return /^[a-z0-9]{12,32}$/.test(token)
}

export function newDriverAccessToken() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")
}

export function driverAppPath(accessToken: string) {
  return `/chofer/${accessToken}`
}
