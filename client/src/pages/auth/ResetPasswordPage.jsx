import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import AuthLayout from './AuthLayout'
import FormField from '../../components/common/FormField'
import { api, getErrorMessage } from '../../services/api'

const schema = z.object({
  password: z.string()
    .min(12, 'Use at least 12 characters')
    .max(128, 'Password must be 128 characters or fewer')
    .regex(/[a-z]/, 'Include a lowercase letter')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/\d/, 'Include a number')
    .regex(/[^A-Za-z0-9]/, 'Include a symbol'),
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match',
})

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const [done, setDone] = useState(false)
  const [serverError, setServerError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  })

  async function onSubmit(values) {
    setServerError('')
    try {
      await api.post('/auth/reset-password', { ...values, token })
      setDone(true)
    } catch (error) {
      setServerError(getErrorMessage(error, 'The password could not be reset.'))
    }
  }

  return (
    <AuthLayout eyebrow="ACCOUNT RECOVERY" title="Choose a new password" description="Create a strong password to secure your account.">
      {done ? (
        <div className="success-panel" role="status"><span className="success-check">✓</span><p>Your password has been updated.</p><Link className="button button-primary" to="/login">Continue to sign in <ArrowRight size={16} /></Link></div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError && <div className="form-alert" role="alert">{serverError}</div>}
          {!token && <div className="form-alert" role="alert">This reset link is incomplete. Request a new one.</div>}
          <FormField id="password" label="New password" type="password" autoComplete="new-password" placeholder="At least 12 characters" error={errors.password?.message} {...register('password')} />
          <FormField id="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" placeholder="Re-enter your password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
          <button className="button button-primary auth-submit" disabled={isSubmitting || !token}>{isSubmitting ? 'Saving…' : 'Set new password'} {!isSubmitting && <ArrowRight size={16} />}</button>
        </form>
      )}
      <Link to="/login" className="back-link"><ArrowLeft size={15} /> Back to sign in</Link>
    </AuthLayout>
  )
}
