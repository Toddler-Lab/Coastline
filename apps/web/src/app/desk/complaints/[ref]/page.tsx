import type { Metadata } from 'next';
import { StaffComplaintPage } from '@/components/complaints/staff-complaint-page';

export const metadata: Metadata = { title: 'Complaint' };

export default async function DeskComplaintPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <StaffComplaintPage base="/desk/complaints" reference={ref} />;
}
