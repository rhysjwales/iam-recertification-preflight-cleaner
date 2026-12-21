import type { ColumnDef } from '../shell/columns';

export const CERT_COLUMNS: ColumnDef[] = [
  { key: 'IdentityName', label: 'IdentityName', required: true, aliases: ['identity name', 'identity', 'display name', 'user name'] },
  { key: 'AccountName', label: 'AccountName', required: true, aliases: ['account name', 'account', 'native identity', 'account id'] },
  { key: 'Application', label: 'Application', required: true, aliases: ['application name', 'app', 'source'] },
  { key: 'Entitlement', label: 'Entitlement', required: true, aliases: ['entitlement name', 'entitlements', 'access', 'role', 'value'] },
  { key: 'IdentityStatus', label: 'IdentityStatus', required: true, aliases: ['identity status', 'status', 'lifecycle state'] },
  { key: 'ManagerId', label: 'ManagerId', required: false, aliases: ['manager id', 'manager', 'manager name', 'managers'] },
  { key: 'ReviewerId', label: 'ReviewerId', required: false, aliases: ['reviewer id', 'reviewer', 'certifier', 'reviewer name'] },
  { key: 'AccountType', label: 'AccountType', required: false, aliases: ['account type', 'type'] },
  { key: 'LastLogin', label: 'LastLogin', required: false, aliases: ['last login', 'last logon'] },
  { key: 'CorrelationStatus', label: 'CorrelationStatus', required: false, aliases: ['correlation status', 'correlated', 'correlation'] },
];

export const IDENTITY_COLUMNS: ColumnDef[] = [
  { key: 'IdentityName', label: 'IdentityName', required: true, aliases: ['identity name', 'identity', 'display name', 'name'] },
  { key: 'Status', label: 'Status', required: true, aliases: ['identity status', 'lifecycle state', 'state'] },
  { key: 'ManagerId', label: 'ManagerId', required: false, aliases: ['manager id', 'manager'] },
  { key: 'Email', label: 'Email', required: false, aliases: ['email address', 'mail', 'e-mail'] },
  { key: 'EmployeeId', label: 'EmployeeId', required: false, aliases: ['employee id', 'employee number', 'staff id', 'id'] },
];

export const HR_COLUMNS: ColumnDef[] = [
  { key: 'EmployeeId', label: 'EmployeeId', required: false, aliases: ['employee id', 'employee number', 'staff id', 'payroll id'] },
  { key: 'IdentityName', label: 'IdentityName', required: false, aliases: ['identity name', 'identity', 'display name', 'name', 'full name'] },
  { key: 'Status', label: 'Status', required: true, aliases: ['employment status', 'hr status', 'state'] },
  { key: 'EndDate', label: 'EndDate', required: true, aliases: ['end date', 'leave date', 'leaving date', 'termination date', 'last day'] },
  { key: 'Department', label: 'Department', required: false, aliases: ['dept', 'division', 'team'] },
  { key: 'ManagerId', label: 'ManagerId', required: false, aliases: ['manager id', 'manager'] },
];
