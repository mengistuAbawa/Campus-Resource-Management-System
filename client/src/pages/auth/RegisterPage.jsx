import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import {
  ArrowLeft, ArrowRight, BadgeCheck, BookOpen, BriefcaseBusiness,
  Eye, EyeOff, GraduationCap, ShieldCheck, Wrench,
} from 'lucide-react'
import AuthLayout from './AuthLayout'
import FormField from '../../components/common/FormField'
import { api, getErrorMessage } from '../../services/api'

const phonePattern = /^[+]?[\d\s().-]{7,30}$/

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().email('Enter a valid email address').max(254),
  phone: z.string().trim().regex(phonePattern, 'Enter a valid phone number'),
  role: z.enum(['student', 'lecturer', 'maintenance_technician', 'security_officer']),
  password: z.string()
    .min(12, 'Use at least 12 characters')
    .max(128, 'Password must be 128 characters or fewer')
    .regex(/[a-z]/, 'Include a lowercase letter')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/\d/, 'Include a number')
    .regex(/[^A-Za-z0-9]/, 'Include a symbol'),
  confirmPassword: z.string(),
  campusId: z.string().min(1, 'Select a campus'),
  departmentId: z.string().optional(),
  roleSpecific: z.object({
    studentId: z.string().optional(),
    faculty: z.string().optional(),
    program: z.string().optional(),
    studyLevel: z.string().optional(),
    academicYear: z.string().optional(),
    semester: z.string().optional(),
    employeeId: z.string().optional(),
    academicPosition: z.string().optional(),
    specialization: z.string().optional(),
    qualification: z.string().optional(),
    officeNumber: z.string().optional(),
    technicalSpecialization: z.string().optional(),
    yearsOfExperience: z.string().optional(),
    securityUnit: z.string().optional(),
    shiftPreference: z.string().optional(),
    supervisor: z.string().optional(),
  }),
}).superRefine((value, ctx) => {
  if (value.role !== 'security_officer' && !value.departmentId) {
    ctx.addIssue({ code: 'custom', path: ['departmentId'], message: 'Department is required' })
  }
  if (value.password !== value.confirmPassword) {
    ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match' })
  }
  if (value.role === 'student') {
    if (!value.roleSpecific.studentId?.trim()) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'studentId'], message: 'Student ID is required' })
    if (!value.roleSpecific.program?.trim()) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'program'], message: 'Program is required' })
    if (!value.roleSpecific.studyLevel) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'studyLevel'], message: 'Study level is required' })
    if (!value.roleSpecific.academicYear?.trim()) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'academicYear'], message: 'Academic year is required' })
  } else {
    if (!value.roleSpecific.employeeId?.trim()) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'employeeId'], message: 'Employee ID is required' })
  }
  if (value.role === 'lecturer') {
    if (!value.roleSpecific.academicPosition) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'academicPosition'], message: 'Academic position is required' })
    if (!value.roleSpecific.specialization?.trim()) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'specialization'], message: 'Specialization is required' })
    if (!value.roleSpecific.qualification?.trim()) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'qualification'], message: 'Educational qualification is required' })
  }
  if (value.role === 'maintenance_technician') {
    if (!value.roleSpecific.technicalSpecialization) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'technicalSpecialization'], message: 'Technical specialization is required' })
    if (!value.roleSpecific.qualification?.trim()) ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'qualification'], message: 'Technical qualification is required' })
  }
  if (value.role === 'security_officer' && !value.roleSpecific.securityUnit?.trim()) {
    ctx.addIssue({ code: 'custom', path: ['roleSpecific', 'securityUnit'], message: 'Assigned security unit is required' })
  }
})

const roleCards = [
  { value: 'student', label: 'Student', description: 'Register for student campus access', icon: GraduationCap },
  { value: 'lecturer', label: 'Lecturer', description: 'Academic teaching staff', icon: BookOpen },
  { value: 'maintenance_technician', label: 'Maintenance Technician', description: 'Campus repair and technical staff', icon: Wrench },
  { value: 'security_officer', label: 'Security Officer', description: 'Campus security operations', icon: ShieldCheck },
]

export default function RegisterPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [campuses, setCampuses] = useState([])
  const [departments, setDepartments] = useState([])
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [optionsError, setOptionsError] = useState('')
  const [visible, setVisible] = useState(false)
  const [serverError, setServerError] = useState('')

  const { register, handleSubmit, watch, setValue, setError, clearErrors, trigger, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '', email: '', phone: '', role: 'student', password: '', confirmPassword: '',
      campusId: '', departmentId: '',
      roleSpecific: {
        studentId: '', faculty: '', program: '', studyLevel: '', academicYear: '', semester: '',
        employeeId: '', academicPosition: '', specialization: '', qualification: '', officeNumber: '',
        technicalSpecialization: '', yearsOfExperience: '', securityUnit: '', shiftPreference: '', supervisor: '',
      },
    },
  })
  const role = watch('role')
  const campusId = watch('campusId')
  const roleSpecific = watch('roleSpecific')
  const values = watch()

  useEffect(() => {
    let active = true
    setOptionsLoading(true)
    api.get('/auth/registration-options')
      .then(({ data }) => { if (active) setCampuses(data.data.campuses || []) })
      .catch((error) => { if (active) setOptionsError(getErrorMessage(error, 'Campus options could not be loaded.')) })
      .finally(() => { if (active) setOptionsLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!campusId) {
      setDepartments([])
      setValue('departmentId', '')
      return undefined
    }
    let active = true
    api.get('/departments/public', { params: { campusId } })
      .then(({ data }) => { if (active) setDepartments(data.data.departments || []) })
      .catch((error) => { if (active) setOptionsError(getErrorMessage(error, 'Departments could not be loaded.')) })
    setValue('departmentId', '')
    return () => { active = false }
  }, [campusId, setValue])

  function selectRole(nextRole) {
    setValue('role', nextRole)
    setValue('departmentId', '')
    setValue('roleSpecific', {
      studentId: '', faculty: '', program: '', studyLevel: '', academicYear: '', semester: '',
      employeeId: '', academicPosition: '', specialization: '', qualification: '', officeNumber: '',
      technicalSpecialization: '', yearsOfExperience: '', securityUnit: '', shiftPreference: '', supervisor: '',
    })
    clearErrors(['departmentId', 'roleSpecific'])
  }

  async function next() {
    setServerError('')
    let fields = []
    if (step === 1) fields = ['role']
    if (step === 2) fields = ['fullName', 'email', 'phone', 'password', 'confirmPassword']
    if (step === 3) {
      fields = ['campusId']
      if (role !== 'security_officer') fields.push('departmentId')
      if (role === 'student') fields.push('roleSpecific.studentId', 'roleSpecific.program', 'roleSpecific.studyLevel', 'roleSpecific.academicYear')
      else fields.push('roleSpecific.employeeId')
      if (role === 'lecturer') fields.push('roleSpecific.academicPosition', 'roleSpecific.specialization', 'roleSpecific.qualification')
      if (role === 'maintenance_technician') fields.push('roleSpecific.technicalSpecialization', 'roleSpecific.qualification')
      if (role === 'security_officer') fields.push('roleSpecific.securityUnit')
    }
    const valid = await trigger(fields)
    if (!valid) {
      setServerError('Please complete all required fields before continuing.')
      return
    }
    setStep((current) => Math.min(current + 1, 5))
  }

  async function onSubmit(values) {
    setServerError('')
    const body = {
      fullName: values.fullName,
      email: values.email,
      phone: values.phone,
      password: values.password,
      confirmPassword: values.confirmPassword,
      role: values.role,
      campusId: values.campusId,
      departmentId: values.departmentId || undefined,
      roleSpecific: values.roleSpecific,
    }
    try {
      await api.post('/auth/register', body)
      navigate('/account/pending', { replace: true, state: { email: values.email } })
    } catch (error) {
      const details = error.response?.data?.error?.details
      if (Array.isArray(details)) {
        details.forEach((detail) => {
          if (detail.field) setError(detail.field, { type: 'server', message: detail.message })
        })
      }
      setServerError(getErrorMessage(error, 'Registration could not be completed.'))
    }
  }

  const selectedRole = roleCards.find((item) => item.value === role)
  const selectedCampus = campuses.find((item) => item.id === campusId)
  const selectedDepartment = departments.find((item) => item.id === values.departmentId)

  return (
    <AuthLayout
      eyebrow="JOIN YOUR CAMPUS"
      title="Create your account"
      description="Complete your role-specific registration request."
      footer={<>Already registered? <Link to="/login">Sign in <ArrowRight size={14} /></Link></>}
    >
      <div className="registration-progress" aria-label="Registration progress">
        {['Account type', 'Personal', 'Role details', 'Review', 'Submit'].map((label, index) => (
          <button type="button" key={label} className={step === index + 1 ? 'active' : step > index + 1 ? 'complete' : ''} onClick={() => step > index + 1 && setStep(index + 1)}>
            <span>{step > index + 1 ? <BadgeCheck size={13} /> : index + 1}</span><small>{label}</small>
          </button>
        ))}
      </div>

      <form className="auth-form register-form registration-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {serverError && <div className="form-alert" role="alert">{serverError}</div>}

        {step === 1 && (
          <section className="registration-step">
            <h3>Select account type</h3>
            <p>Choose the role that matches your campus responsibility.</p>
            <div className="role-card-grid">
              {roleCards.map((item) => {
                const Icon = item.icon
                return (
                  <button type="button" key={item.value} className={`role-card ${role === item.value ? 'active' : ''}`} onClick={() => selectRole(item.value)}>
                    <span><Icon size={21} /></span><strong>{item.label}</strong><small>{item.description}</small>
                  </button>
                )
              })}
            </div>
            <p className="form-hint"><strong>Restricted roles:</strong> Department Head, Resource Manager, Campus Admin, and Super Admin are assigned by authorized administrators.</p>
          </section>
        )}

        {step === 2 && (
          <section className="registration-step">
            <h3>Personal information</h3>
            <div className="registration-grid">
              <FormField id="fullName" label="Full name" required autoComplete="name" placeholder="Your full name" error={errors.fullName?.message} {...register('fullName')} />
              <FormField id="email" label="Email address" required type="email" autoComplete="email" placeholder="you@university.edu" error={errors.email?.message} {...register('email')} />
              <FormField id="phone" label="Phone number" required type="tel" autoComplete="tel" placeholder="+251 900 000 000" error={errors.phone?.message} {...register('phone')} />
              <div />
              <div className="password-field">
                <FormField id="password" label="Password" required type={visible ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 12 characters" error={errors.password?.message} {...register('password')} />
                <button type="button" className="password-toggle" onClick={() => setVisible((value) => !value)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
              <FormField id="confirmPassword" label="Confirm password" required type={visible ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="registration-step">
            <h3>{selectedRole?.label} information</h3>
            {optionsLoading ? <p className="form-hint">Loading campus options…</p> : (
              <div className="registration-grid">
                <label className="form-field"><span>Campus <b>*</b></span><select value={campusId} {...register('campusId')}><option value="">Select campus</option>{campuses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{errors.campusId && <small className="field-error">{errors.campusId.message}</small>}</label>
                {role !== 'security_officer' && <label className="form-field"><span>{role === 'student' ? 'Department' : 'Assigned Department'} <b>{role === 'student' ? '*' : '*'}</b></span><select {...register('departmentId')} disabled={!campusId}><option value="">Select department</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{errors.departmentId && <small className="field-error">{errors.departmentId.message}</small>}</label>}

                {role === 'student' && <>
                  <FormField id="studentId" label="Student ID" required error={errors.roleSpecific?.studentId?.message} {...register('roleSpecific.studentId')} />
                  <FormField id="faculty" label="Faculty / College" {...register('roleSpecific.faculty')} />
                  <FormField id="program" label="Program / Field of Study" required error={errors.roleSpecific?.program?.message} {...register('roleSpecific.program')} />
                  <label className="form-field"><span>Study level <b>*</b></span><select {...register('roleSpecific.studyLevel')}><option value="">Select level</option>{['Diploma','Bachelor','Masters','Doctorate','Certificate'].map((item) => <option key={item}>{item}</option>)}</select>{errors.roleSpecific?.studyLevel && <small className="field-error">{errors.roleSpecific.studyLevel.message}</small>}</label>
                  <FormField id="academicYear" label="Academic Year" required error={errors.roleSpecific?.academicYear?.message} placeholder="e.g. Year 2" {...register('roleSpecific.academicYear')} />
                  <label className="form-field"><span>Semester <small className="optional-label">Optional</small></span><select {...register('roleSpecific.semester')}><option value="">Select semester</option>{['Semester 1','Semester 2','Summer'].map((item) => <option key={item}>{item}</option>)}</select></label>
                </>}

                {role === 'lecturer' && <>
                  <FormField id="employeeId" label="Employee ID" required error={errors.roleSpecific?.employeeId?.message} {...register('roleSpecific.employeeId')} />
                  <label className="form-field"><span>Academic position <b>*</b></span><select {...register('roleSpecific.academicPosition')}><option value="">Select position</option>{['Lecturer','Assistant Professor','Associate Professor','Professor'].map((item) => <option key={item}>{item}</option>)}</select>{errors.roleSpecific?.academicPosition && <small className="field-error">{errors.roleSpecific.academicPosition.message}</small>}</label>
                  <FormField id="specialization" label="Specialization" required error={errors.roleSpecific?.specialization?.message} {...register('roleSpecific.specialization')} />
                  <FormField id="qualification" label="Educational Qualification" required error={errors.roleSpecific?.qualification?.message} {...register('roleSpecific.qualification')} />
                  <FormField id="officeNumber" label="Office Number" {...register('roleSpecific.officeNumber')} />
                </>}

                {role === 'maintenance_technician' && <>
                  <FormField id="employeeId" label="Employee ID" required error={errors.roleSpecific?.employeeId?.message} {...register('roleSpecific.employeeId')} />
                  <label className="form-field"><span>Technical specialization <b>*</b></span><select {...register('roleSpecific.technicalSpecialization')}><option value="">Select specialization</option>{['Computer Hardware','Networking','Electrical','Plumbing','Furniture Repair','General Maintenance','Other'].map((item) => <option key={item}>{item}</option>)}</select>{errors.roleSpecific?.technicalSpecialization && <small className="field-error">{errors.roleSpecific.technicalSpecialization.message}</small>}</label>
                  <FormField id="qualification" label="Technical Qualification" required error={errors.roleSpecific?.qualification?.message} {...register('roleSpecific.qualification')} />
                  <FormField id="yearsExperience" label="Years of Experience" type="number" {...register('roleSpecific.yearsOfExperience')} />
                </>}

                {role === 'security_officer' && <>
                  <FormField id="employeeId" label="Employee ID" required error={errors.roleSpecific?.employeeId?.message} {...register('roleSpecific.employeeId')} />
                  <FormField id="securityUnit" label="Assigned Security Unit" required error={errors.roleSpecific?.securityUnit?.message} {...register('roleSpecific.securityUnit')} />
                  <label className="form-field"><span>Shift preference <small className="optional-label">Optional</small></span><select {...register('roleSpecific.shiftPreference')}><option value="">Select shift</option>{['Morning','Afternoon','Night','Rotating'].map((item) => <option key={item}>{item}</option>)}</select></label>
                  <FormField id="supervisor" label="Supervisor" {...register('roleSpecific.supervisor')} />
                </>}
              </div>
            )}
            {optionsError && <small className="field-error">{optionsError}</small>}
          </section>
        )}

        {step === 4 && (
          <section className="registration-step registration-review">
            <h3>Review registration</h3>
            <div className="review-grid">
              <article><h4>Account</h4><p><strong>{selectedRole?.label}</strong></p></article>
              <article><h4>Personal</h4><p><strong>{values.fullName}</strong><small>{values.email}</small><small>{values.phone}</small></p></article>
              <article><h4>Campus</h4><p><strong>{selectedCampus?.name || 'Not selected'}</strong><small>{selectedDepartment?.name || 'No department assigned'}</small></p></article>
              <article><h4>Role details</h4><p>{Object.entries(roleSpecific).filter(([, value]) => value).slice(0, 8).map(([key, value]) => <small key={key}><b>{key.replace(/([A-Z])/g, ' $1')}:</b> {value}</small>)}</p></article>
            </div>
          </section>
        )}

        {step === 5 && (
          <section className="registration-step registration-submit">
            <span className="registration-submit-icon"><BadgeCheck size={28} /></span>
            <h3>Submit for approval</h3>
            <p>Your registration will remain pending until an authorized administrator approves the account.</p>
          </section>
        )}

        <div className="registration-actions">
          {step > 1 && <button type="button" className="button button-secondary" onClick={() => setStep((current) => current - 1)}><ArrowLeft size={16} /> Back</button>}
          {step < 5 && <button type="button" className="button button-primary" onClick={next}>Continue <ArrowRight size={16} /></button>}
          {step === 5 && <button type="submit" className="button button-primary" disabled={isSubmitting}>{isSubmitting ? 'Submitting…' : 'Submit registration'} {!isSubmitting && <ArrowRight size={16} />}</button>}
        </div>
      </form>
    </AuthLayout>
  )
}
