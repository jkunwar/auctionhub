import { forwardRef } from 'react'
import { useFormField } from './FormField'

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, rows = 4, ...props }, ref) => {
    const ctx = useFormField()
    return (
      <textarea
        id={ctx?.fieldId}
        aria-invalid={ctx?.hasError ? 'true' : undefined}
        aria-describedby={ctx?.hasError ? ctx.errorId : undefined}
        rows={rows}
        ref={ref}
        {...props}
        className={`input resize-none ${ctx?.hasError ? 'border-red-500 focus:ring-red-500' : ''} ${className ?? ''}`.trim()}
      />
    )
  },
)
Textarea.displayName = 'Textarea'
