import type { Metadata } from 'next';
import { StaffComplaintPage } from '@/components/complaints/staff-complaint-page';

export const metadata: Metadata = { title: 'Complaint' };

export default async function AdminComplaintPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <StaffComplaintPage base="/admin/complaints" reference={ref} />;
}
