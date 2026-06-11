const express = require("express");
const router = express.Router();
const asyncWrap = require("../utils/asyncWrap");
const User = require("../models/user");
const controllersPages = require("../controllers/pages");
const { isUserLoggedIn, isOwner } = require("../utils/middlewares");
function escapeRegex(text) {
  return text.replace(/[-[\]{}()*+?.,\\^$|]/g, "\\$&");
}

// Landing page - all songs
router.get("/", asyncWrap(controllersPages.renderLandingPage));

// getting terms and condition page
router.get("/terms", asyncWrap(controllersPages.renderTermsPage));

// getting privacy and policy page
router.get("/privacy", asyncWrap(controllersPages.renderPrivacyPage));

// getting about page
router.get("/about", asyncWrap(controllersPages.renderAboutPage));

// searched listings
router.get("/search", asyncWrap(controllersPages.renderSearchResults));

module.exports = router;
