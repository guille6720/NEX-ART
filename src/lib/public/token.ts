const TOKEN_PATTERN = /^[a-z0-9]{8,32}$/

export function isPublicTripToken(token: string) {
  return TOKEN_PATTERN.test(token)
}
