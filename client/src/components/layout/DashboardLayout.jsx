import PageHeader from '../common/PageHeader'

export default function DashboardLayout({ eyebrow, title, description, children, action }) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} description={description} action={action} />
      {children}
    </>
  )
}
