const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.API_KEY,
  api_secret: process.env.API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: (req, file) => {
    const isAudioOrVideo =
      file &&
      file.mimetype &&
      (file.mimetype.startsWith("audio/") ||
        file.mimetype.startsWith("video/"));
    return {
      folder: "Naetify",
      resource_type: isAudioOrVideo ? "video" : "image",
      allowed_formats: [
        "png",
        "jpg",
        "jpeg",
        "gif",
        "mp4",
        "mov",
        "mp3",
        "wav",
        "m4a",
        "flac",
        "aac",
        "ogg",
        "webm",
        "mpeg",
        "mpg",
      ],
    };
  },
});

module.exports = {
  cloudinary,
  storage,
};
