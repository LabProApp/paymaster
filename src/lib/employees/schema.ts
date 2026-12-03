import { z } from "zod";

export const employeeFormSchema = z.object({
  employeeCode: z.string().min(1, "Employee ID is required").max(50),
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().max(100).optional().or(z.literal("")),
  preferredName: z.string().max(100).optional().or(z.literal("")),
  personalEmail: z.string().email("Enter a valid email").optional().or(z.literal("")),
  officialEmail: z.string().email("Enter a valid email").optional().or(z.literal("")),
  mobile: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number")
    .optional()
    .or(z.literal("")),
  dateOfBirth: z.string().optional().or(z.literal("")),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional().or(z.literal("")),
  dateOfJoining: z.string().min(1, "Date of joining is required"),
  employmentType: z.enum(["full_time", "part_time", "contract", "intern", "consultant"]),
  departmentId: z.string().uuid().optional().or(z.literal("")),
  designationId: z.string().uuid().optional().or(z.literal("")),
  locationId: z.string().uuid().optional().or(z.literal("")),
  costCenterId: z.string().uuid().optional().or(z.literal("")),
  panNumber: z
    .string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "PAN must be in the format AAAAA9999A")
    .optional()
    .or(z.literal("")),
  bankAccountNumber: z.string().max(34).optional().or(z.literal("")),
  bankIfsc: z
    .string()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC code")
    .optional()
    .or(z.literal("")),
  bankName: z.string().max(100).optional().or(z.literal("")),
});

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;
