import { Department, Role, User } from '../types/crm';
import { getModulePermission } from './permissions';

export const PREPARATION_DEPARTMENT_ID = 'dept-ops';

export function getPreparationTeamMembers(users: User[], roles: Role[]): User[] {
  return users
    .filter((user) => {
      const role = roles.find((item) => item.id === user.roleId);
      return (
        user.departmentId === PREPARATION_DEPARTMENT_ID &&
        getModulePermission(role, 'preparation').edit
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

export function getPreparationTeamLead(
  users: User[],
  roles: Role[],
  departments: Department[]
): User | undefined {
  const teamMembers = getPreparationTeamMembers(users, roles);
  const teamLeads = teamMembers.filter((user) => {
    const role = roles.find((item) => item.id === user.roleId);
    return getModulePermission(role, 'preparation').approve;
  });
  const departmentLeadId = departments.find(
    (department) => department.id === PREPARATION_DEPARTMENT_ID
  )?.supervisorUserId;

  return (
    teamLeads.find((user) => user.id === departmentLeadId) ??
    teamLeads[0]
  );
}
