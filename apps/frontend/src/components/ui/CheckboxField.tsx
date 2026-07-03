import { forwardRef } from 'react'

export interface CheckboxFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode
  error?: string
}

export const CheckboxField = forwardRef<HTMLInputElement, CheckboxFieldProps>(
  ({ label, error, id, className, ...props }, ref) => {
    const fieldId = id ?? (typeof label === 'string' ? label.toLowerCase().replace(/\s+/g, '-') : undefined)
    const errorId = fieldId ? `${fieldId}-error` : undefined

    return (
      <div>
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            id={fieldId}
            ref={ref}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error && errorId ? errorId : undefined}
            {...props}
            className={`mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-red-600 focus:ring-red-500 focus:ring-2 ${className ?? ''}`}
          />
          <span className="text-sm text-gray-700 leading-5">{label}</span>
        </label>
        {error && (
          <p id={errorId} role="alert" className="text-red-600 text-xs mt-1 ml-7">
            {error}
          </p>
        )}
      </div>
    )
  },
)
CheckboxField.displayName = 'CheckboxField'
