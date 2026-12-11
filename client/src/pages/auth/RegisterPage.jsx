import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import AuthLayout from './AuthLayout'
import FormField from '../../components/common/FormField'
import { api, getErrorMessage } from '../../services/api'

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().optional(),
  departmentId: z.string().optional(),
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

export default function RegisterPage() {
  const navigate = useNavigate()
  const [departments, setDepartments] = useState([])
  const [departmentError, setDepartmentError] = useState('')
  const [serverError, setServerError] = useState('')
  const [visible, setVisible] = useState(false)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', phone: '', departmentId: '', password: '', confirmPassword: '' },
  })

  useEffect(() => {
    let active = true
    api.get('/departments/public')
      .then(({ data }) => { if (active) setDepartments(data.data.departments) })
      .catch((error) => { if (active) setDepartmentError(getErrorMessage(error, 'Departments could not be loaded.')) })
    return () => { active = false }
  }, [])

  async function onSubmit(values) {
    setServerError('')
    const body = { ...values }
    if (!body.departmentId) delete body.departmentId
    if (!body.phone) delete body.phone
    try {
      await api.post('/auth/register', body)
      navigate('/account/pending', { replace: true, state: { email: values.email } })
    } catch (error) {
      const details = error.response?.data?.error?.details
      let firstFieldMessage = ''
      if (Array.isArray(details)) {
        details.forEach((detail) => {
          if (detail.field && ['fullName', 'email', 'phone', 'departmentId', 'password', 'confirmPassword'].includes(detail.field)) {
            setError(detail.field, { type: 'server', message: detail.message })
          }
        })
        firstFieldMessage = details.map((detail) => detail.message).join('. ')
      }
      setServerError(firstFieldMessage || getErrorMessage(error, 'Registration could not be completed.'))
    }
  }

  return (
    <AuthLayout
      eyebrow="JOIN YOUR CAMPUS"
      title="Create your account"
      description="Submit your details. An administrator will review your request."
      footer={<>Already registered? <Link to="/login">Sign in <ArrowRight size={14} /></Link></>}
    >
      <form className="auth-form register-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {serverError && <div className="form-alert" role="alert">{serverError}</div>}
        <FormField id="fullName" label="Full name" autoComplete="name" placeholder="Your full name" error={errors.fullName?.message} {...register('fullName')} />
        <FormField id="email" label="Campus email" type="email" autoComplete="email" placeholder="you@university.edu" error={errors.email?.message} {...register('email')} />
        <FormField id="phone" label="Phone number" type="tel" autoComplete="tel" placeholder="+1 555 0100" error={errors.phone?.message} {...register('phone')} />
        <label className="form-field" htmlFor="departmentId">
          <span>Department <small className="optional-label">Optional</small></span>
          <select id="departmentId" {...register('departmentId')}>
            <option value="">Select a department</option>
            {departments.map((department) => <option value={department.id} key={department.id}>{department.name}</option>)}
          </select>
          {errors.departmentId && <small className="field-error">{errors.departmentId.message}</small>}
          {departmentError && <small className="field-error">{departmentError}</small>}
        </label>
        <div className="password-field">
          <FormField id="password" label="Password" type={visible ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 12 characters" error={errors.password?.message} {...register('password')} />
          <button type="button" className="password-toggle" onClick={() => setVisible((value) => !value)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        <FormField id="confirmPassword" label="Confirm password" type={visible ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <p className="form-hint">New accounts receive the Student role and must be approved before sign-in.</p>
        <button className="button button-primary auth-submit" disabled={isSubmitting}>
          {isSubmitting ? 'Submitting request…' : 'Request access'} {!isSubmitting && <ArrowRight size={16} />}
        </button>
      </form>
    </AuthLayout>
  )
}
