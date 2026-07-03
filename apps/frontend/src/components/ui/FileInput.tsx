import { forwardRef } from 'react'
import { useFormField } from './FormField'

export type FileInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>

export const FileInput = forwardRef<HTMLInputElement, FileInputProps>(
  ({ className, ...props }, ref) => {
    const ctx = useFormField()
    return (
      <input
        type="file"
        id={ctx?.fieldId}
        aria-invalid={ctx?.hasError ? 'true' : undefined}
        aria-describedby={ctx?.hasError ? ctx.errorId : undefined}
        ref={ref}
        {...props}
        className={[
          'block w-full text-sm text-gray-500',
          'file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0',
          'file:text-sm file:font-medium file:bg-red-50 file:text-red-700',
          'hover:file:bg-red-100 file:cursor-pointer cursor-pointer',
          ctx?.hasError ? 'ring-1 ring-red-500 rounded-lg' : '',
          className ?? '',
        ]
          .filter(Boolean)
          .join(' ')}
      />
    )
  },
)
FileInput.displayName = 'FileInput'
