import { ZardBreadcrumbComponent }          from '@/components/breadcrumb/breadcrumb.component'
import { ZardBreadcrumbEllipsisComponent }  from '@/components/breadcrumb/breadcrumb.component'
import { ZardBreadcrumbItemComponent }      from '@/components/breadcrumb/breadcrumb.component'
import { ZardBreadcrumbLinkComponent }      from '@/components/breadcrumb/breadcrumb.component'
import { ZardBreadcrumbPageComponent }      from '@/components/breadcrumb/breadcrumb.component'
import { ZardBreadcrumbSeparatorComponent } from '@/components/breadcrumb/breadcrumb.component'

export const ZardBreadcrumbImports = [
  ZardBreadcrumbComponent,
  ZardBreadcrumbItemComponent,
  ZardBreadcrumbLinkComponent,
  ZardBreadcrumbPageComponent,
  ZardBreadcrumbSeparatorComponent,
  ZardBreadcrumbEllipsisComponent,
] as const;
