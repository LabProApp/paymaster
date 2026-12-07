export interface DefaultOnboardingTask {
  taskName: string;
  description?: string;
  ownerRole: "hr_user" | "company_admin" | "payroll_admin" | "employee";
  displayOrder: number;
}

/**
 * A starter onboarding checklist, inserted for every new hire. Admins can
 * add/remove tasks per employee afterwards — this is a reasonable default,
 * not a fixed company policy.
 */
export const DEFAULT_ONBOARDING_TASKS: DefaultOnboardingTask[] = [
  { taskName: "Offer letter signed and returned", ownerRole: "employee", displayOrder: 1 },
  { taskName: "ID proof and address proof collected", ownerRole: "hr_user", displayOrder: 2 },
  { taskName: "PAN and bank details verified", ownerRole: "hr_user", displayOrder: 3 },
  { taskName: "Salary structure assigned", ownerRole: "payroll_admin", displayOrder: 4 },
  { taskName: "Statutory enrolment (PF/ESI) completed", ownerRole: "hr_user", displayOrder: 5 },
  { taskName: "IT assets and access provisioned", ownerRole: "hr_user", displayOrder: 6 },
  { taskName: "Induction / orientation completed", ownerRole: "hr_user", displayOrder: 7 },
];
