import { createContext, useContext } from 'react'

interface FormFieldContextValue {
  fieldId: string
  errorId: string
  hasError: boolean
}

const FormFieldContext = createContext<FormFieldContextValue | null>(null)

export function useFormField() {
  return useContext(FormFieldContext)
}

interface FormFieldProps {
  label: string
  error?: string
  id?: string
  children: React.ReactNode
}

export function FormField({ label, error, id, children }: FormFieldProps) {
  const fieldId = id ?? label.toLowerCase().replace(/\s+/g, '-')
  const errorId = `${fieldId}-error`

  return (
    <FormFieldContext.Provider value={{ fieldId, errorId, hasError: !!error }}>
      <div>
        <label htmlFor={fieldId} className="block text-sm font-medium text-gray-700 mb-1.5">
          {label}
        </label>
        {children}
        <p id={errorId} role="alert" className={`text-xs mt-1 min-h-4 ${error ? 'text-red-600' : ''}`}>
          {error}
        </p>
      </div>
    </FormFieldContext.Provider>
  )
}
