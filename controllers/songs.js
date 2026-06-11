const express = require("express");
const Song = require("../models/song");
const User = require("../models/user");
const asyncWrap = require("../utils/asyncWrap");
const { cloudinary } = require("../cloudConfig");

module.exports.gettingAllSongs = async (req, res) => {
  // Determine requested genre (raw key like 'sad', 'chill', or 'all')
  const rawGenre = (req.query.genre || "all").toString().toLowerCase();

  // Map raw keys to stored model enum values. 'all' means no filter.
  const genreMap = {
    sad: "Sad",
    chill: "Chill",
    romantic: "Romantic",
    rap: "Pop",
    pop: "Pop",
    gym: "Gym",
    focus: "Focus",
    relax: "Relax",
    all: null,
  };

  const mapped = Object.prototype.hasOwnProperty.call(genreMap, rawGenre)
    ? genreMap[rawGenre]
    : null;

  const filter = mapped ? { genre: mapped } : {};
  const songs = await Song.find(filter).populate("user", "name");

  res.render("songs/allSongs", {
    songs,
    currentGenre: rawGenre,
    title: "Naetify – Your player, your vibe",
    metaDescription: "Explore all songs contributed by the Naetify community.",
  });
};

module.exports.gettingSingleSong = async (req, res) => {
  const { _id } = req.params;
  const song = await Song.findById(_id).populate("user", "name");
  if (!song) {
    req.flash && req.flash("error", "Song not found.");
    return res.redirect("/song");
  }
  // determine if current user has saved this song to their playlist
  let isSaved = false;
  try {
    if (req.user && (req.user._id || req.user.id)) {
      const user = await User.findById(req.user._id || req.user.id).select(
        "playlist",
      );
      if (user && Array.isArray(user.playlist)) {
        isSaved = user.playlist.some((p) => String(p) === String(song._id));
      }
    }
  } catch (e) {
    // swallow errors here and default to not-saved
    isSaved = false;
  }

  res.render("songs/songDetail", {
    song,
    isSaved,
    title: `${song.title} – Naetify`,
    metaDescription: `Listen to ${song.title} by ${song.artists.join(
      ", ",
    )} on Naetify.`,
  });
};

module.exports.togglePlaylist = async (req, res) => {
  try {
    const { _id } = req.params;
    const userId = req.user && (req.user._id || req.user.id);
    if (!userId) {
      return res.status(401).json({ error: "Please login to continue." });
    }
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }
    const song = await Song.findById(_id);
    if (!song) {
      return res.status(404).json({ error: "Song not found." });
    }

    const alreadyIndex = user.playlist.findIndex(
      (p) => String(p) === String(_id),
    );
    let action = "";
    let message = "";
    if (alreadyIndex === -1) {
      user.playlist.push(_id);
      action = "added";
      message = "Song added to your playlist.";
    } else {
      user.playlist.splice(alreadyIndex, 1);
      action = "removed";
      message = "Song removed from your playlist.";
    }
    await user.save();
    // keep a server-side flash for non-AJAX flows
    req.flash && req.flash("success", message);
    return res.json({ ok: true, action, message });
  } catch (err) {
    console.error("Error toggling playlist:", err);
    return res.status(500).json({ error: "Unable to update playlist." });
  }
};

module.exports.renderAddingNewSongForm = (req, res) => {
  res.render("songs/newSong", {
    title: "Add Song – Naetify",
    metaDescription: "add a new song for the Naetify community.",
  });
};

module.exports.postingNewSong = async (req, res) => {
  try {
    const { title } = req.body;
    const artist01 = (req.body.artist01 || "").trim();
    const artist02 = (req.body.artist02 || "").trim();
    const rawGenre = (req.body.genre || "").toString().toLowerCase();

    if (!title || !title.trim()) {
      req.flash && req.flash("error", "Song title is required.");
      return res.redirect("back");
    }
    if (!artist01) {
      req.flash && req.flash("error", "At least one artist name is required.");
      return res.redirect("back");
    }

    // Map incoming genre values to model enum
    const genreMap = {
      sad: "Sad",
      chill: "Chill",
      romantic: "Romantic",
      rap: "Pop",
      pop: "Pop",
      gym: "Gym",
      focus: "Focus",
      relax: "Relax",
    };
    const genre = genreMap[rawGenre];
    if (!genre) {
      req.flash && req.flash("error", "Please select a valid genre.");
      return res.redirect("back");
    }

    if (!req.file) {
      req.flash && req.flash("error", "Please upload an audio file.");
      return res.redirect("back");
    }

    const file = req.file;
    // Basic mimetype check to allow audio files. Some audio containers
    // (e.g., .mpeg) may be reported as video/mpeg by the client, so
    // accept video/* as well to avoid rejecting valid audio uploads.
    if (
      !file.mimetype ||
      !(file.mimetype.startsWith("audio") || file.mimetype.startsWith("video"))
    ) {
      req.flash && req.flash("error", "Only audio files are allowed.");
      return res.redirect("back");
    }

    const url = file.path || file.secure_url || file.url || file.location || "";
    const filename = file.filename || file.originalname || "";

    const artists = [artist01];
    if (artist02) artists.push(artist02);

    const song = new Song({
      title: title.trim(),
      artists,
      genre,
      audio: { url, filename },
      user: req.user && req.user._id,
    });

    await song.save();
    req.flash && req.flash("success", "Song uploaded successfully!");
    res.redirect("/song");
  } catch (err) {
    console.error("Error uploading song:", err);
    req.flash && req.flash("error", "Failed to upload song. Try again.");
    res.redirect("back");
  }
};

module.exports.renderSongDetailsEditForm = async (req, res) => {
  try {
    const id = req.params._id || req.params.id;
    const song = await Song.findById(id);
    if (!song) {
      req.flash && req.flash("error", "Song not found.");
      return res.redirect("/song");
    }

    // derive a raw genre key suitable for the select options (e.g., 'sad', 'chill')
    const rawGenre = (song.genre || "").toString().toLowerCase();

    res.render("songs/editSongInfo", {
      song,
      rawGenre,
      title: `Edit ${song.title} – Naetify`,
      metaDescription: `Edit details for ${song.title}`,
    });
  } catch (err) {
    console.error("Error rendering edit form:", err);
    req.flash && req.flash("error", "Unable to load edit form.");
    return res.redirect("/song");
  }
};

module.exports.postSongUpdatedDetails = async (req, res) => {
  try {
    const id = req.params._id || req.params.id;
    const { title } = req.body;
    const artist01 = (req.body.artist01 || "").trim();
    const artist02 = (req.body.artist02 || "").trim();
    const rawGenre = (req.body.genre || "").toString().toLowerCase();

    if (!title || !title.trim()) {
      req.flash && req.flash("error", "Song title is required.");
      return res.redirect("back");
    }
    if (!artist01) {
      req.flash && req.flash("error", "At least one artist name is required.");
      return res.redirect("back");
    }

    // Map incoming genre values to model enum
    const genreMap = {
      sad: "Sad",
      chill: "Chill",
      romantic: "Romantic",
      rap: "Pop",
      pop: "Pop",
      gym: "Gym",
      focus: "Focus",
      relax: "Relax",
    };
    const genre = genreMap[rawGenre];
    if (!genre) {
      req.flash && req.flash("error", "Please select a valid genre.");
      return res.redirect("back");
    }

    const song = await Song.findById(id);
    if (!song) {
      req.flash && req.flash("error", "Song not found.");
      return res.redirect("/song");
    }

    // Update only editable fields (do not touch audio/url)
    song.title = title.trim();
    const artists = [artist01];
    if (artist02) artists.push(artist02);
    song.artists = artists;
    song.genre = genre;

    await song.save();

    req.flash && req.flash("success", "Song updated successfully!");
    return res.redirect(`/song/${song._id}`);
  } catch (err) {
    console.error("Error updating song:", err);
    req.flash && req.flash("error", "Failed to update song. Try again.");
    return res.redirect("back");
  }
};

module.exports.destroySong = async (req, res) => {
  try {
    const id = req.params._id || req.params.id;
    const song = await Song.findById(id);
    if (!song) {
      req.flash && req.flash("error", "Song not found.");
      return res.redirect("/song");
    }

    // Attempt to remove the audio file from Cloudinary (best-effort)
    const publicId = song.audio && song.audio.filename;
    if (publicId) {
      try {
        // Try common resource types; some audio files may be stored as video or raw
        await cloudinary.uploader.destroy(publicId, { resource_type: "video" });
      } catch (e1) {
        try {
          await cloudinary.uploader.destroy(publicId, { resource_type: "raw" });
        } catch (e2) {
          try {
            await cloudinary.uploader.destroy(publicId, {
              resource_type: "image",
            });
          } catch (e3) {
            console.error(
              "Cloudinary: failed to delete resource",
              publicId,
              e3,
            );
          }
        }
      }
    }

    // Delete song document
    await Song.findByIdAndDelete(id);

    // Remove references from all users' playlists
    try {
      await User.updateMany({ playlist: id }, { $pull: { playlist: id } });
    } catch (e) {
      // non-fatal if cleanup fails
      console.error("Failed to remove song from user playlists:", e);
    }

    req.flash && req.flash("success", "Song deleted successfully.");
    return res.redirect("/song");
  } catch (err) {
    console.error("Error deleting song:", err);
    req.flash && req.flash("error", "Failed to delete song. Try again.");
    return res.redirect("back");
  }
};
