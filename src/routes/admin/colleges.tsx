import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/admin/colleges')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/admin/colleges"!</div>
}
