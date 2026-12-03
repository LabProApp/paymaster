export function invitationEmail(params: { companyName: string; roleName: string; siteUrl: string }) {
  return {
    subject: `You've been invited to ${params.companyName} on PayMaster`,
    html: `<p>You've been invited to join <strong>${params.companyName}</strong> on PayMaster as a <strong>${params.roleName}</strong>.</p>
<p>Sign in (or create an account with this email address) to accept the invitation: <a href="${params.siteUrl}/login">${params.siteUrl}/login</a></p>`,
  };
}

export function payslipAvailableEmail(params: { periodLabel: string; siteUrl: string }) {
  return {
    subject: `Your payslip for ${params.periodLabel} is available`,
    html: `<p>Your payslip for <strong>${params.periodLabel}</strong> has been finalized and is now available.</p>
<p>View it here: <a href="${params.siteUrl}/me/payslips">${params.siteUrl}/me/payslips</a></p>`,
  };
}

export function declarationReviewedEmail(params: { sectionCode: string; status: string; comments?: string | null; siteUrl: string }) {
  return {
    subject: `Your tax declaration (${params.sectionCode}) was ${params.status}`,
    html: `<p>Your declaration for <strong>${params.sectionCode}</strong> was marked <strong>${params.status}</strong>.</p>
${params.comments ? `<p>Reviewer comments: ${params.comments}</p>` : ""}
<p>View details: <a href="${params.siteUrl}/me/declarations">${params.siteUrl}/me/declarations</a></p>`,
  };
}

export function payrollApprovalRequestEmail(params: { periodLabel: string; companyName: string; siteUrl: string }) {
  return {
    subject: `Payroll run for ${params.periodLabel} needs your approval`,
    html: `<p>A payroll run for <strong>${params.companyName}</strong>, period <strong>${params.periodLabel}</strong>, has been submitted and is awaiting your approval.</p>
<p>Review it here: <a href="${params.siteUrl}/payroll">${params.siteUrl}/payroll</a></p>`,
  };
}
