import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import AuthLayout from './AuthLayout'
import FormField from '../../components/common/FormField'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../services/api'

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

const dashboardForRole = (role) => `/dashboard/${role}`

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [visible, setVisible] = useState(false)
  const [serverError, setServerError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(values) {
    setServerError('')
    try {
      const user = await signIn(values)
      navigate(dashboardForRole(user.role), { replace: true })
    } catch (error) {
      const code = error.response?.data?.error?.code
      if (['ACCOUNT_PENDING', 'ACCOUNT_REJECTED', 'ACCOUNT_SUSPENDED'].includes(code)) {
        navigate('/account/status', { replace: true, state: { code, message: getErrorMessage(error) } })
        return
      }
      setServerError(getErrorMessage(error, 'We could not sign you in. Please try again.'))
    }
  }

  return (
    <AuthLayout
      eyebrow="WELCOME BACK"
      title="Sign in to your campus"
      description="Use your approved campus account to continue."
      footer={<>New to Campus? <Link to="/register">Create an account <ArrowRight size={14} /></Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {serverError && <div className="form-alert" role="alert">{serverError}</div>}
        <FormField id="email" label="Campus email" type="email" autoComplete="email" placeholder="you@university.edu" error={errors.email?.message} {...register('email')} />
        <div className="password-field">
          <FormField id="password" label="Password" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" error={errors.password?.message} {...register('password')} />
          <button type="button" className="password-toggle" onClick={() => setVisible((value) => !value)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        <div className="form-options"><span><LockKeyhole size={13} /> Secure sign-in</span><Link to="/forgot-password">Forgot password?</Link></div>
        <button className="button button-primary auth-submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Sign in'} {!isSubmitting && <ArrowRight size={16} />}
        </button>
      </form>
    </AuthLayout>
  )
}
