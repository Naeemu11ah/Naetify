const mongoose = require("mongoose");

const SongSchema = new mongoose.Schema({
  title: {
    type: String,
    trim: true,
    required: true,
  },
  // Allow 1 or 2 artists for a song, and ensure they are non-empty strings
  artists: {
    type: [
      {
        type: String,
        trim: true,
      },
    ],
    required: true,
    validate: {
      validator: function (arr) {
        return Array.isArray(arr) && arr.length >= 1 && arr.length <= 2;
      },
      message: "Provide 1 or 2 artists for the song",
    },
  },
  genre: {
    type: String,
    enum: ["Sad", "Chill", "Romantic", "Pop", "Gym", "Focus", "Relax"],
    required: true,
  },
  audio: {
    url: { type: String, required: true },
    filename: { type: String, required: true },
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Song", SongSchema);
