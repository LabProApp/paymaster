export interface DefaultClearanceTask {
  taskName: string;
  ownerRole: "hr_user" | "company_admin" | "payroll_admin";
  displayOrder: number;
}

/**
 * A starter exit clearance checklist, inserted whenever an exit is
 * initiated. Admins can add/remove tasks per exit afterwards.
 */
export const DEFAULT_CLEARANCE_TASKS: DefaultClearanceTask[] = [
  { taskName: "Knowledge transfer completed", ownerRole: "hr_user", displayOrder: 1 },
  { taskName: "Company assets returned (laptop, ID card, etc.)", ownerRole: "hr_user", displayOrder: 2 },
  { taskName: "IT access and accounts revoked", ownerRole: "hr_user", displayOrder: 3 },
  { taskName: "Pending expense claims and loans/advances cleared", ownerRole: "payroll_admin", displayOrder: 4 },
  { taskName: "Exit interview completed", ownerRole: "hr_user", displayOrder: 5 },
  { taskName: "Full and final settlement computed", ownerRole: "payroll_admin", displayOrder: 6 },
];
