const express = require("express");
const router = express.Router({ mergeParams: true });
const asyncWrap = require("../utils/asyncWrap");
const passport = require("passport");
const {
  userPrevPage,
  isUserLoggedIn,
  isUserOwner,
} = require("../utils/middlewares");
const controllersUser = require("../controllers/user");
const multer = require("multer");
const cloudConfig = require("../cloudConfig");

// signup
router
  .route("/signup")
  .get(controllersUser.renderSignupForm)
  .post(asyncWrap(controllersUser.postingSignupForm));

// logging in
router
  .route("/login")
  .get(controllersUser.renderLoginForm)
  .post(
    userPrevPage,
    passport.authenticate("local", {
      failureRedirect: "/login",
      failureFlash: true,
    }),
    controllersUser.afterLogin,
  );

// get user playlist
router.get(
  "/user/:id/playlist",
  isUserLoggedIn,
  asyncWrap(controllersUser.getUserPlaylist),
);

// deleting user account
router.delete(
  "/user/:id/delete",
  isUserLoggedIn,
  isUserOwner,
  asyncWrap(controllersUser.deleteUserAccount),
);

// logout
router.get("/logout", controllersUser.logout);

module.exports = router;
