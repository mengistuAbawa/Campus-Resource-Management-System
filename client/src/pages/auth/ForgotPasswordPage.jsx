import { useState } from 'react'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import AuthLayout from './AuthLayout'
import FormField from '../../components/common/FormField'
import { api, getErrorMessage } from '../../services/api'

const schema = z.object({ email: z.string().email('Enter a valid email address') })

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('')
  const [serverError, setServerError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) })

  async function onSubmit(values) {
    setServerError('')
    try {
      const { data } = await api.post('/auth/forgot-password', values)
      setMessage(data.message)
    } catch (error) {
      setServerError(getErrorMessage(error, 'We could not process that request.'))
    }
  }

  return (
    <AuthLayout eyebrow="ACCOUNT RECOVERY" title="Reset your password" description="Enter the email address linked to your campus account.">
      {message ? (
        <div className="success-panel" role="status"><span className="success-check">✓</span><p>{message}</p><small>If the account exists, check the configured email inbox for a secure reset link.</small></div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError && <div className="form-alert" role="alert">{serverError}</div>}
          <FormField id="email" label="Campus email" type="email" autoComplete="email" placeholder="you@university.edu" error={errors.email?.message} {...register('email')} />
          <button className="button button-primary auth-submit" disabled={isSubmitting}>{isSubmitting ? 'Sending…' : 'Send reset link'} {!isSubmitting && <ArrowRight size={16} />}</button>
        </form>
      )}
      <Link to="/login" className="back-link"><ArrowLeft size={15} /> Back to sign in</Link>
    </AuthLayout>
  )
}
