import { Field } from '@base-ui/react/field'
import type { InputHTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from '../cx'

export const fieldBox = cx(
  'h-12 w-full rounded-[14px] border-[1.5px] border-field-line bg-field px-4 text-ink',
  'placeholder:text-muted disabled:opacity-60 data-invalid:border-danger',
)

export interface FieldShellProps {
  label: string
  hint?: string
  error?: string
  /** Đứng ngang nhãn, sát mép phải. Nằm sau ô nhập nên phím Tab vẫn tới ô nhập trước. */
  aside?: ReactNode
  children: ReactNode
}

/** Nhãn, ô nhập, gợi ý và lỗi được nối với nhau để trình đọc màn hình đọc đủ. */
export function FieldShell({ label, hint, error, aside, children }: FieldShellProps) {
  return (
    <Field.Root invalid={Boolean(error)} className="relative flex flex-col gap-1.5">
      <Field.Label className="text-sm font-semibold">{label}</Field.Label>
      {children}
      {aside && <span className="absolute -top-2 right-0">{aside}</span>}
      {hint && !error && (
        <Field.Description className="text-[13px] text-muted">{hint}</Field.Description>
      )}
      {error && (
        <Field.Error match className="text-[13px] font-medium text-danger">
          {error}
        </Field.Error>
      )}
    </Field.Root>
  )
}

/** Ô nhập nhiều dòng, tự cao theo nội dung. */
export function TextArea({
  label,
  hint,
  error,
  value,
  onChange,
  placeholder,
  maxLength,
  autoFocus,
  short,
  boxRef,
}: {
  label: string
  hint?: string
  error?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  maxLength?: number
  autoFocus?: boolean
  /** Bắt đầu bằng một dòng, gõ dài thì tự cao lên. */
  short?: boolean
  /** Ô nhập thật, để chèn chữ vào đúng chỗ con trỏ. */
  boxRef?: Ref<HTMLTextAreaElement>
}) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      <Field.Control
        value={value}
        onValueChange={onChange}
        placeholder={placeholder}
        maxLength={maxLength}
        autoFocus={autoFocus}
        render={<textarea ref={boxRef} rows={short ? 1 : 3} />}
        className={cx(
          fieldBox,
          'field-sizing-content h-auto max-h-64 resize-none py-3',
          !short && 'min-h-24',
        )}
      />
    </FieldShell>
  )
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string
  hint?: string
  error?: string
  value: string
  onChange: (value: string) => void
  trailing?: ReactNode
  aside?: ReactNode
}

export function TextField({
  label,
  hint,
  error,
  onChange,
  trailing,
  aside,
  className,
  defaultValue: _,
  ...rest
}: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} aside={aside}>
      <span className="relative block">
        <Field.Control
          {...rest}
          onValueChange={onChange}
          className={cx(fieldBox, trailing ? 'pr-13' : undefined, className)}
        />
        {trailing && <span className="absolute inset-y-0.5 right-1">{trailing}</span>}
      </span>
    </FieldShell>
  )
}
