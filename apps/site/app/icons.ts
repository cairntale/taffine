// Kubai Line's round geometry, with enough weight for the poster's flat colors.
export const icon = {
  size: 18,
  strokeWidth: 2.5,
  variant: 'fill',
  trigger: 'auto',
} as const

export const trailingIcon = { ...icon, className: 'trailing', size: '1.08em' }
