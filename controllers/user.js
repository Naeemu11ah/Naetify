const User = require("../models/user");
const Song = require("../models/song");
const { cloudinary } = require("../cloudConfig");

module.exports.renderSignupForm = (req, res) => {
  res.render("users/signup", {
    title: "Create Account – Naetify",
    metaDescription: "Sign up to contribute to the Naetify community.",
  });
};

module.exports.postingSignupForm = async (req, res, next) => {
  try {
    const { name, username, password } = req.body || {};
    const trimmedName = name ? String(name).trim() : "";
    const trimmedUsername = username ? String(username).trim() : "";
    const rawPassword = password ? String(password) : "";

    if (!trimmedName || !trimmedUsername || !rawPassword) {
      req.flash("error", "Name, username and password are required.");
      res.locals.errorMessage = req.flash("error");
      return res.status(400).render("users/signup", {
        title: "Create Account – Naetify",
        metaDescription: "Sign up to contribute to the Naetify community.",
      });
    }

    // Create user with only the allowed fields: name and username
    const newUser = new User({ username: trimmedUsername, name: trimmedName });
    const registeredUser = await User.register(newUser, rawPassword);

    req.login(registeredUser, (err) => {
      if (err) return next(err);
      req.flash("success", "Welcome to Naetify!");
      return res.redirect("/song");
    });
  } catch (err) {
    req.flash(
      "error",
      err && err.message ? err.message : "Account not created!",
    );
    res.locals.errorMessage = req.flash("error");
    return res.status(400).render("users/signup", {
      title: "Create Account – Naetify",
      metaDescription: "Sign up to contribute to the Naetify community.",
    });
  }
};

module.exports.renderLoginForm = (req, res) => {
  const next = req.query && req.query.next ? req.query.next : "";
  const nextFollowing =
    req.query && req.query.nextFollowing ? req.query.nextFollowing : "";
  res.render("users/login", {
    title: "Login – Naetify",
    metaDescription: "Login to your Naetify account.",
    next,
    nextFollowing,
  });
};

module.exports.afterLogin = async (req, res) => {
  req.flash("success", "Successfully Logged in!");
  // Prefer explicit `next` from the login form (POST body) if it's an internal path
  const bodyNext = req.body && req.body.next ? req.body.next : null;
  const nextFollowing =
    req.body && req.body.nextFollowing ? req.body.nextFollowing : null;
  if (bodyNext && String(bodyNext).startsWith("/song")) {
    return res.redirect(bodyNext);
  }
  if (nextFollowing) {
    return res.redirect(`/user/${req.user._id}/following`);
  }
  let userPrevPage = res.locals.userPrevPage || "/song";
  res.redirect(userPrevPage);
};

module.exports.logout = (req, res, next) => {
  req.logOut((err) => {
    if (err) {
      return next(err);
    }
    req.flash("success", "Successfully Logged out!");
    res.redirect("/song");
  });
};

module.exports.getUserPlaylist = async (req, res) => {
  try {
    const { id } = req.params;
    // Find user and populate the playlist with song documents
    const user = await User.findById(id).populate({
      path: "playlist",
      populate: { path: "user", select: "name" },
    });
    if (!user) {
      req.flash && req.flash("error", "User not found.");
      return res.redirect("/song");
    }
    const playlist = user.playlist || [];
    res.render("users/playList", {
      title: `${user.name}'s Playlist – Naetify`,
      metaDescription: `Browse ${user.name}'s saved songs on Naetify.`,
      playlist,
      playlistOwner: user,
    });
  } catch (err) {
    console.error("Error loading playlist:", err);
    req.flash && req.flash("error", "Unable to load playlist.");
    return res.redirect("/song");
  }
};

module.exports.deleteUserAccount = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      req.flash && req.flash("error", "User not found.");
      return res.redirect("/song");
    }

    // Find songs uploaded by this user
    const songs = await Song.find({ user: id }).select("_id audio");
    const songIds = songs.map((s) => s._id);

    // Delete associated Cloudinary audio files (best-effort)
    for (const s of songs) {
      const publicId = s.audio && (s.audio.filename || s.audio.public_id);
      if (!publicId) continue;
      try {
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

    // Delete song documents
    if (songIds.length > 0) {
      await Song.deleteMany({ _id: { $in: songIds } });
      // Remove deleted songs from any user's playlist
      try {
        await User.updateMany(
          { playlist: { $in: songIds } },
          { $pull: { playlist: { $in: songIds } } },
        );
      } catch (e) {
        console.error("Failed to remove deleted songs from playlists:", e);
      }
    }

    // Finally delete the user
    await User.findByIdAndDelete(id);

    // Log out the user if possible and redirect
    req.logOut((err) => {
      if (err) console.error("Error logging out after account deletion:", err);
      req.flash &&
        req.flash("success", "Your account and uploaded songs were deleted.");
      return res.redirect("/song");
    });
  } catch (err) {
    console.error("Error deleting user account:", err);
    req.flash && req.flash("error", "Failed to delete account. Try again.");
    return res.redirect("back");
  }
};
