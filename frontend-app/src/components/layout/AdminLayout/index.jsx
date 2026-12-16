import React from 'react';
import DashboardShell from '../DashboardShell';
import { ADMIN_NAV } from '../navConfig';
import RequireRole from '../RequireRole';

export default function AdminLayout() {
  return (
    <RequireRole role="ADMIN">
      <DashboardShell groups={ADMIN_NAV} workspaceLabel="Admin" homePath="/admin/dashboard" />
    </RequireRole>
  );
}
