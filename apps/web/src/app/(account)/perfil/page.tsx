import type { Metadata } from 'next';
import { ProfileView } from '@/features/profile/profile-view';

export const metadata: Metadata = { title: 'Perfil', robots: { index: false } };

export default function ProfilePage() {
  return (
    <main className="shell space-y-6 py-8 md:py-12">
      <h1 className="title-1">Perfil</h1>
      <ProfileView />
    </main>
  );
}
