const two = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`

/** Today on the device, as "YYYY-MM-DD". */
export const todayIso = (): string => iso(new Date())

/** The same day some years from now, as "YYYY-MM-DD". */
export const plusYearsIso = (years: number): string => {
  const d = new Date()
  d.setFullYear(d.getFullYear() + years)
  return iso(d)
}
