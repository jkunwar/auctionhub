import { forwardRef } from 'react'
import { useFormField } from './FormField'

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => {
    const ctx = useFormField()
    return (
      <select
        id={ctx?.fieldId}
        aria-invalid={ctx?.hasError ? 'true' : undefined}
        aria-describedby={ctx?.hasError ? ctx.errorId : undefined}
        ref={ref}
        {...props}
        className={`input bg-white ${ctx?.hasError ? 'border-red-500 focus:ring-red-500' : ''} ${className ?? ''}`.trim()}
      >
        {children}
      </select>
    )
  },
)
Select.displayName = 'Select'
