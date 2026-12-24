const CLOUD_NAME = "s27m4hwr";

export type CloudinaryPreset =
  | "kuchalo_business_photos"
  | "kuchalo_room_media"
  | "kuchalo_province_photos";
// Note: place/category media uses kuchalo_province_photos preset for now
// since only 3 presets were created.

export const uploadToCloudinary = async (
  file: File,
  preset: CloudinaryPreset,
): Promise<{ url: string; publicId: string }> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", preset);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`,
    { method: "POST", body: formData },
  );
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return { url: data.secure_url as string, publicId: data.public_id as string };
};

// Replace an existing Cloudinary image by publicId.
// NOTE: Deletion from Cloudinary requires a signed request (backend).
// For now, just upload the new image and overwrite the Firestore URL.
// TODO: when a backend is added, call the Cloudinary Admin API to delete the old asset by publicId.
export const replaceCloudinaryImage = async (
  file: File,
  preset: CloudinaryPreset,
  _oldPublicId?: string,
): Promise<{ url: string; publicId: string }> => {
  return uploadToCloudinary(file, preset);
};

export const getVideoDuration = (file: File): Promise<number> =>
  new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(video.src);
      resolve(video.duration);
    };
    video.onerror = () => reject(new Error("Could not read video metadata"));
    video.src = URL.createObjectURL(file);
  });
