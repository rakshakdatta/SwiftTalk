'use client';

import { useEffect, useState } from 'react';
import { BACKEND_URL } from '@/lib/backend';
import { initials } from '@/lib/format';
import type { User } from '@/types/chat';

const colors = ['#e0784f', '#4f86c6', '#9a6ad6', '#2f9e87', '#c45c7c', '#b98a2e'];

export default function UserAvatar({
  user,
  size = 46,
  online = false,
  version = 0,
}: {
  user: User | null | undefined;
  size?: number;
  online?: boolean;
  version?: number;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [user?.id, user?.hasProfileImage, version]);
  const showImage = user?.hasProfileImage && !broken;

  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <span
        className="grid size-full select-none place-items-center overflow-hidden rounded-full font-semibold text-white"
        style={{ background: colors[(user?.id ?? 0) % colors.length], fontSize: size * 0.34 }}
      >
        {showImage ? (
          <img
            src={`${BACKEND_URL}/users/${user.id}/profile-image?v=${version}`}
            alt=""
            onError={() => setBroken(true)}
            className="size-full object-cover"
          />
        ) : user ? (
          initials(user.username)
        ) : (
          '?'
        )}
      </span>
      {online && (
        <span aria-label="online" className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-panel bg-[#2ecc71]" />
      )}
    </span>
  );
}
