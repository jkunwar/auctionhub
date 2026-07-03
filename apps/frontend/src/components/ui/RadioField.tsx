import { forwardRef } from 'react'

export interface RadioFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode
}

export const RadioField = forwardRef<HTMLInputElement, RadioFieldProps>(
  ({ label, id, className, ...props }, ref) => {
    const fieldId = id ?? (typeof label === 'string' ? label.toLowerCase().replace(/\s+/g, '-') : undefined)

    return (
      <label className="flex items-center gap-3 cursor-pointer select-none">
        <input
          type="radio"
          id={fieldId}
          ref={ref}
          {...props}
          className={`h-4 w-4 shrink-0 border-gray-300 text-red-600 focus:ring-red-500 focus:ring-2 ${className ?? ''}`}
        />
        <span className="text-sm text-gray-700">{label}</span>
      </label>
    )
  },
)
RadioField.displayName = 'RadioField'

export interface RadioGroupProps {
  legend: string
  error?: string
  children: React.ReactNode
}

export function RadioGroup({ legend, error, children }: RadioGroupProps) {
  return (
    <fieldset>
      <legend className="block text-sm font-medium text-gray-700 mb-2">{legend}</legend>
      <div className="space-y-2">{children}</div>
      {error && (
        <p role="alert" className="text-red-600 text-xs mt-1">
          {error}
        </p>
      )}
    </fieldset>
  )
}
