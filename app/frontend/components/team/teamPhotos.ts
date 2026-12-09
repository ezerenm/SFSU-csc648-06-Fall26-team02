/** Photo in /public for each member's profile slug (first name, lower case). */
export const TEAM_PHOTOS: Record<string, string> = {
  calvin: "/CM_CINE440-1.png",
  daksh: "/daksh.jpeg",
  ezeren: "/EzerenNewYorkPic.jpeg",
  noah: "/NoahHeadshot.jpg",
  sumit: "/sumit.png",
  tyler: "/TylerAvatar.jpg",
};

/** Where to center each photo in its round frame (CSS object-position); default is the middle. */
export const TEAM_PHOTO_POSITION: Record<string, string> = {
  calvin: "38% 45%",
};

/** "Sumit Kumar" to "sumit", the /about/<slug> page name. */
export const profileSlug = (name: string) => name.trim().split(/\s+/)[0].toLowerCase();
