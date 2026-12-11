import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import PageHeader from '../../components/common/PageHeader'
import FormField from '../../components/common/FormField'
import { useAuth } from '../../hooks/useAuth'
import { api, getErrorMessage } from '../../services/api'

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter your name').max(120),
  phone: z.string().optional(),
})

export default function ProfilePage() {
  const { user, updateUser } = useAuth()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    values: { fullName: user.fullName, phone: user.phone || '' },
  })

  async function onSubmit(values) {
    try {
      const { data } = await api.put(`/users/${user.id}`, values)
      updateUser(data.data.user)
      toast.success('Profile updated.')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Profile could not be updated.'))
    }
  }

  return (
    <>
      <PageHeader eyebrow="ACCOUNT SETTINGS" title="My profile" description="Manage the personal information connected to your campus account." />
      <div className="profile-layout">
        <section className="panel profile-card">
          <div className="profile-avatar">{user.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
          <h2>{user.fullName}</h2><p>{user.roleName}</p>
          <span className={user.accountStatus === 'APPROVED' ? 'status-pill status-approved' : 'status-pill'}>{user.accountStatus}</span>
          <div className="profile-meta"><span>Email</span><strong>{user.email}</strong><span>Department</span><strong>{user.department || 'Not assigned'}</strong></div>
        </section>
        <section className="panel profile-form-panel">
          <div className="panel-heading"><div><h2>Personal details</h2><p>Changes are saved to your campus profile.</p></div></div>
          <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <FormField id="fullName" label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
            <FormField id="email" label="Email address" type="email" value={user.email} disabled readOnly />
            <FormField id="phone" label="Phone number" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
            <button className="button button-primary" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save changes'}</button>
          </form>
        </section>
      </div>
    </>
  )
}
