"use client";
import { useState } from "react";
import { CircleUserRound } from "lucide-react";

export function ProfileAvatar({
  photoUrl,
  name,
  className = "",
}: {
  photoUrl?: string;
  name?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState("");
  return (
    <span aria-hidden="true" className={`profile-avatar ${className}`}>
      {photoUrl?.startsWith("https://") && failed !== photoUrl ? (
        <img
          src={photoUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(photoUrl)}
        />
      ) : (
        name?.trim().slice(0, 1).toUpperCase() || <CircleUserRound />
      )}
    </span>
  );
}
