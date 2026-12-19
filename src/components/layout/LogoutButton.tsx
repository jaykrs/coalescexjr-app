"use client";

export function LogoutButton() {
  return (
    <button
      type="button"
      className="btn-outline min-h-[44px]"
      onClick={async () => {
        await fetch("/api/v1/auth/logout", { method: "POST" });
        window.location.assign("/");
      }}
    >
      Log out
    </button>
  );
}
