const express = require("express");
const router = express.Router();
const Song = require("../models/song");
const asyncWrap = require("../utils/asyncWrap");
const multer = require("multer");
const { storage } = require("../cloudConfig");
const upload = multer({ storage });
const controllersSongs = require("../controllers/songs");
const { isUserLoggedIn, isSongOwner } = require("../utils/middlewares");

// getting all songs
router.get("/", asyncWrap(controllersSongs.gettingAllSongs));

// save/remove song in user's playlist
router.post(
  "/:_id/playlist",
  isUserLoggedIn,
  asyncWrap(controllersSongs.togglePlaylist),
);

// editing song's details
router.get(
  "/:id/edit",
  isUserLoggedIn,
  isSongOwner,
  asyncWrap(controllersSongs.renderSongDetailsEditForm),
);
router.post(
  "/:id/edit",
  isUserLoggedIn,
  isSongOwner,
  asyncWrap(controllersSongs.postSongUpdatedDetails),
);

// deleting a song
router.delete(
  "/:_id",
  isUserLoggedIn,
  isSongOwner,
  asyncWrap(controllersSongs.destroySong),
);

// adding new song
router.get(
  "/new",
  isUserLoggedIn,
  asyncWrap(controllersSongs.renderAddingNewSongForm),
);
router.post(
  "/new",
  isUserLoggedIn,
  upload.single("audioFile"),
  asyncWrap(controllersSongs.postingNewSong),
);

// getting single song
router.get("/:_id", asyncWrap(controllersSongs.gettingSingleSong));

module.exports = router;
