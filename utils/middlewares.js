const Song = require("../models/song");

// is user logged in or not
module.exports.isUserLoggedIn = (req, res, next) => {
  if (!req.isAuthenticated()) {
    // Detect AJAX / JSON requests and respond with 401 JSON instead of redirecting
    const wantsJson =
      (req.get &&
        req.get("Accept") &&
        req.get("Accept").indexOf("application/json") !== -1) ||
      req.xhr ||
      (req.get && req.get("X-Requested-With") === "XMLHttpRequest");

    if (wantsJson) {
      return res.status(401).json({ error: "Please login to continue." });
    }

    req.session.userPrevPage = req.originalUrl;
    req.flash("error", "Please log in to continue!");
    return res.redirect("/login");
  }
  next();
};

// page url before login
module.exports.userPrevPage = (req, res, next) => {
  if (req.session.userPrevPage) {
    res.locals.userPrevPage = req.session.userPrevPage;
  }
  next();
};

// song owner
module.exports.isSongOwner = async (req, res, next) => {
  try {
    const id = req.params._id || req.params.id;
    const song = await Song.findById(id);
    if (!song) {
      req.flash && req.flash("error", "Song not found.");
      return res.redirect("/song");
    }

    const currentUserId =
      req.user && (req.user._id || req.user.id)
        ? String(req.user._id || req.user.id)
        : "";
    const songOwnerId = String(song.user || "");

    if (!currentUserId || songOwnerId !== currentUserId) {
      req.flash && req.flash("error", "You do not have permission to do that.");
      return res.redirect(`/song/${id}`);
    }

    next();
  } catch (err) {
    next(err);
  }
};

// account owner
module.exports.isUserOwner = (req, res, next) => {
  try {
    const id = req.params.id || req.params._id;
    const currentUserId =
      req.user && (req.user._id || req.user.id)
        ? String(req.user._id || req.user.id)
        : "";
    if (!currentUserId || String(id) !== currentUserId) {
      req.flash && req.flash("error", "You do not have permission to do that.");
      return res.redirect("back");
    }
    next();
  } catch (err) {
    next(err);
  }
};
