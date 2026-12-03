import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatINR, formatDate } from "@/lib/utils";

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: "Helvetica", color: "#1e293b" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 16, borderBottom: "2pt solid #1D4ED8", paddingBottom: 8 },
  companyName: { fontSize: 16, fontWeight: 700, color: "#1E3A5F" },
  muted: { color: "#4B5563" },
  sectionTitle: { fontSize: 11, fontWeight: 700, marginTop: 14, marginBottom: 6, color: "#1E3A5F" },
  infoGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 8 },
  infoCell: { width: "50%", marginBottom: 4 },
  table: { borderTop: "1pt solid #E5E7EB" },
  row: { flexDirection: "row", borderBottom: "1pt solid #E5E7EB", paddingVertical: 4 },
  rowLabel: { flex: 1 },
  rowAmount: { width: 90, textAlign: "right" },
  totalsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 10, paddingTop: 6, borderTop: "1pt solid #1E3A5F" },
  netPayBox: { marginTop: 18, padding: 10, backgroundColor: "#EFF6FF", borderRadius: 4 },
  footer: { marginTop: 24, fontSize: 8, color: "#4B5563" },
});

export interface PayslipLineItem {
  name: string;
  amount: number;
}

export interface PayslipDocumentProps {
  companyName: string;
  companyAddress?: string;
  periodLabel: string;
  employeeName: string;
  employeeCode: string;
  designation?: string;
  department?: string;
  dateOfJoining?: string;
  paidDays: number;
  totalDays: number;
  earnings: PayslipLineItem[];
  deductions: PayslipLineItem[];
  grossEarnings: number;
  totalDeductions: number;
  netPay: number;
  netPayInWords: string;
}

export function PayslipDocument(props: PayslipDocumentProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.companyName}>{props.companyName}</Text>
            {props.companyAddress && <Text style={styles.muted}>{props.companyAddress}</Text>}
          </View>
          <View>
            <Text style={{ fontSize: 12, fontWeight: 700 }}>Payslip</Text>
            <Text style={styles.muted}>{props.periodLabel}</Text>
          </View>
        </View>

        <View style={styles.infoGrid}>
          <Text style={styles.infoCell}>Employee: {props.employeeName}</Text>
          <Text style={styles.infoCell}>Employee ID: {props.employeeCode}</Text>
          <Text style={styles.infoCell}>Department: {props.department ?? "—"}</Text>
          <Text style={styles.infoCell}>Designation: {props.designation ?? "—"}</Text>
          <Text style={styles.infoCell}>Date of joining: {props.dateOfJoining ? formatDate(props.dateOfJoining) : "—"}</Text>
          <Text style={styles.infoCell}>
            Paid days: {props.paidDays} / {props.totalDays}
          </Text>
        </View>

        <View style={{ flexDirection: "row", gap: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Earnings</Text>
            <View style={styles.table}>
              {props.earnings.map((item, idx) => (
                <View style={styles.row} key={idx}>
                  <Text style={styles.rowLabel}>{item.name}</Text>
                  <Text style={styles.rowAmount}>{formatINR(item.amount)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.totalsRow}>
              <Text style={{ fontWeight: 700 }}>Gross earnings</Text>
              <Text style={{ fontWeight: 700 }}>{formatINR(props.grossEarnings)}</Text>
            </View>
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Deductions</Text>
            <View style={styles.table}>
              {props.deductions.map((item, idx) => (
                <View style={styles.row} key={idx}>
                  <Text style={styles.rowLabel}>{item.name}</Text>
                  <Text style={styles.rowAmount}>{formatINR(item.amount)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.totalsRow}>
              <Text style={{ fontWeight: 700 }}>Total deductions</Text>
              <Text style={{ fontWeight: 700 }}>{formatINR(props.totalDeductions)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.netPayBox}>
          <Text style={{ fontSize: 13, fontWeight: 700, color: "#1E3A5F" }}>Net pay: {formatINR(props.netPay)}</Text>
          <Text style={styles.muted}>In words: {props.netPayInWords}</Text>
        </View>

        <Text style={styles.footer}>
          This is a system-generated payslip from PayMaster. Figures are computed from the salary structure and
          payroll inputs in effect for this period.
        </Text>
      </Page>
    </Document>
  );
}
