import { Building2 } from 'lucide-react'
import { DEPARTMENT_ICONS } from './departmentIcons'

export function DepartmentIcon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const Icon = DEPARTMENT_ICONS[name] ?? Building2
  return <Icon size={size} className={className} aria-hidden="true" />
}
