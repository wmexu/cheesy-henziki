import React from 'react';
import { RoomClient } from '@/components/RoomClient';

export default async function LobbyPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <RoomClient code={code} />;
}
