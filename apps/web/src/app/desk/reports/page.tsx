import { redirect } from 'next/navigation';

/** The desk's "Reports" placeholder became the complaints queue (WP-23). */
export default function DeskReportsPage() {
  redirect('/desk/complaints');
}
