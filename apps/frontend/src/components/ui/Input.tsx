import { forwardRef } from 'react'
import { useFormField } from './FormField'

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => {
    const ctx = useFormField()
    return (
      <input
        id={ctx?.fieldId}
        aria-invalid={ctx?.hasError ? 'true' : undefined}
        aria-describedby={ctx?.hasError ? ctx.errorId : undefined}
        ref={ref}
        {...props}
        className={`input ${ctx?.hasError ? 'border-red-500 focus:ring-red-500' : ''} ${className ?? ''}`.trim()}
      />
    )
  },
)
Input.displayName = 'Input'
