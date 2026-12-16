/** What the browser is told. The API key itself never leaves the server. */
export type Settings = {
  keySet: boolean
  keyLast4: string
  from_email: string
  to_email: string
}
