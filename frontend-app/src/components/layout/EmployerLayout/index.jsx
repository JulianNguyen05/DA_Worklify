import React from 'react';
import DashboardShell from '../DashboardShell';
import { EMPLOYER_NAV } from '../navConfig';
import RequireRole from '../RequireRole';

export default function EmployerLayout() {
  return (
    <RequireRole role="EMPLOYER">
      <DashboardShell groups={EMPLOYER_NAV} workspaceLabel="Employer" homePath="/employer/dashboard" />
    </RequireRole>
  );
}
