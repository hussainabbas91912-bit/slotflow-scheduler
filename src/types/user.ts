/** The signed-in host. Tomorrow this maps to the `User` table + Google OAuth account. */
export interface UserProfile {
  id: string;
  name: string;
  /** Public handle used in booking URLs: /{username}/{eventSlug} */
  username: string;
  email: string;
  /** IANA timezone the host works in, e.g. "Asia/Karachi". */
  timezone: string;
}
