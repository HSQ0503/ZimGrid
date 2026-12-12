export const minimum = 475.5
export const maximum = 488.5

export function operatingFraction(level: number) {
  return (level - minimum) / (maximum - minimum)
}
